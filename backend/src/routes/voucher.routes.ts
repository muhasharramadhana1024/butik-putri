import { NextFunction, Request, Response, Router } from 'express';
import { UserRole } from '@prisma/client';
import * as voucherService from '../services/voucher.service.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { createVoucherSchema, updateVoucherSchema } from '../validators/order.validator.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const vouchers = await voucherService.listPublicVouchers();
    sendSuccess(res, vouchers);
  } catch (err) {
    next(err);
  }
});

router.get(
  '/admin/all',
  authenticate,
  requireRole(UserRole.ADMIN),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const vouchers = await voucherService.listAllVouchersAdmin();
      sendSuccess(res, vouchers);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: createVoucherSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const voucher = await voucherService.createVoucher(req.user!.id, req.body, req.ip);
      sendSuccess(res, voucher, 'Voucher created', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: updateVoucherSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const voucher = await voucherService.updateVoucher(
        req.user!.id,
        String(req.params.id),
        req.body,
        req.ip
      );
      sendSuccess(res, voucher, 'Voucher updated');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
