import { NextFunction, Request, Response, Router } from 'express';
import { UserRole } from '@prisma/client';
import { uploadImageBuffer } from '../config/cloudinary.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { uploadImage } from '../middlewares/upload.js';
import { BadRequestError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();

router.post(
  '/avatar',
  authenticate,
  uploadImage.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new BadRequestError('Image file is required');
      }
      const result = await uploadImageBuffer(req.file.buffer, 'avatars');
      sendSuccess(res, result, 'Avatar uploaded', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/admin',
  authenticate,
  requireRole(UserRole.ADMIN),
  uploadImage.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new BadRequestError('Image file is required');
      }
      const folder = typeof req.body?.folder === 'string' && ['products', 'categories', 'branding'].includes(req.body.folder)
        ? req.body.folder
        : 'products';
      const result = await uploadImageBuffer(req.file.buffer, folder);
      sendSuccess(res, result, 'Image uploaded', 201);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
