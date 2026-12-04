import { NextFunction, Request, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { authenticate } from '../middlewares/auth.js';
import { BadRequestError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { generateVirtualTryOn } from '../services/vto.service.js';

const router = Router();

const ALLOWED_VTO_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const MAX_VTO_BYTES = 7 * 1024 * 1024; // 7 MB

const uploadVtoImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VTO_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_VTO_MIMES.has(file.mimetype)) {
      cb(new BadRequestError('Unsupported image format. Please upload JPG, JPEG, or PNG.'));
      return;
    }
    cb(null, true);
  },
});

const vtoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip || 'anonymous',
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many Virtual Try-On requests. Please wait a few minutes before trying again.',
  },
});

const generateBodySchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
  category: z.enum(['tops', 'bottoms', 'one-pieces']).optional(),
  consentAccepted: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .refine((v) => v === true, 'Explicit consent is required before processing your photo'),
});

router.post(
  '/generate',
  authenticate,
  vtoLimiter,
  uploadVtoImage.single('personImage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new BadRequestError('Personal photo (personImage) is required');
      }

      const parsed = generateBodySchema.parse(req.body);

      const result = await generateVirtualTryOn({
        personImageBuffer: req.file.buffer,
        personMimeType: req.file.mimetype,
        productId: parsed.productId,
        category: parsed.category,
      });

      sendSuccess(res, result, 'Virtual Try-On generated successfully');
    } catch (err) {
      next(err);
    } finally {
      // Explicitly release buffer reference immediately after processing
      if (req.file) {
        req.file.buffer = Buffer.alloc(0);
      }
    }
  }
);

export default router;
