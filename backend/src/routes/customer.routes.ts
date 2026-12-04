import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import * as customerService from '../services/customer.service.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate);

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(8).max(20).optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
  avatarPublicId: z.string().optional().nullable(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Z]/, 'Must include uppercase letter')
    .regex(/[a-z]/, 'Must include lowercase letter')
    .regex(/[0-9]/, 'Must include number'),
});

const addressSchema = z.object({
  label: z.string().trim().min(2).max(40).default('Rumah'),
  recipientName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  province: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(10),
  streetAddress: z.string().trim().min(5).max(500),
  deliveryInstructions: z.string().trim().max(300).optional(),
  isDefault: z.boolean().optional().default(false),
});

router.patch(
  '/profile',
  validate({ body: updateProfileSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await customerService.updateProfile(req.user!.id, req.body);
      sendSuccess(res, profile, 'Profile updated');
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/password',
  validate({ body: changePasswordSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await customerService.changePassword(
        req.user!.id,
        req.body.currentPassword,
        req.body.newPassword
      );
      sendSuccess(res, null, 'Password updated successfully');
    } catch (err) {
      next(err);
    }
  }
);

router.get('/addresses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const addresses = await customerService.listAddresses(req.user!.id);
    sendSuccess(res, addresses);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/addresses',
  validate({ body: addressSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const address = await customerService.createAddress(req.user!.id, req.body);
      sendSuccess(res, address, 'Address created', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/addresses/:id',
  validate({ body: addressSchema.partial() }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const address = await customerService.updateAddress(
        req.user!.id,
        String(req.params.id),
        req.body
      );
      sendSuccess(res, address, 'Address updated');
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/addresses/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await customerService.deleteAddress(req.user!.id, String(req.params.id));
    sendSuccess(res, null, 'Address deleted');
  } catch (err) {
    next(err);
  }
});

export default router;
