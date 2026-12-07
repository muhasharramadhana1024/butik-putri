import { NextFunction, Request, Response, Router } from 'express';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recordAuditLog } from '../utils/audit.js';
import { sendSuccess } from '../utils/response.js';
import { isMidtransConfigured } from '../services/payment.service.js';

const router = Router();

const updateSettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(80).optional(),
  logoUrl: z.string().url().optional().nullable(),
  logoPublicId: z.string().optional().nullable(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().trim().min(6).max(30).optional(),
  whatsappNumber: z.string().trim().min(8).max(25).optional(),
  instagramUrl: z.string().url().optional().nullable().or(z.literal('')),
  tiktokUrl: z.string().url().optional().nullable().or(z.literal('')),
  storeAddress: z.string().trim().max(500).optional().nullable(),
  defaultReservationHours: z.coerce.number().int().min(1).max(168).optional(),
  paymentGatewayProvider: z.string().trim().max(60).optional().nullable(),
});

async function getOrCreateSettings() {
  let setting = await prisma.storeSetting.findFirst();
  if (!setting) {
    setting = await prisma.storeSetting.create({ data: {} });
  }
  return setting;
}

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const setting = await getOrCreateSettings();
    sendSuccess(res, {
      storeName: setting.storeName,
      logoUrl: setting.logoUrl,
      contactEmail: setting.contactEmail,
      contactPhone: setting.contactPhone,
      whatsappNumber: setting.whatsappNumber,
      instagramUrl: setting.instagramUrl,
      tiktokUrl: setting.tiktokUrl,
      storeAddress: setting.storeAddress,
      defaultReservationHours: setting.defaultReservationHours,
      paymentGatewayEnabled: isMidtransConfigured(),
      paymentGatewayProvider: setting.paymentGatewayProvider || 'midtrans',
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: updateSettingsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const setting = await getOrCreateSettings();
      const updated = await prisma.storeSetting.update({
        where: { id: setting.id },
        data: {
          ...req.body,
          paymentGatewayEnabled: isMidtransConfigured(),
        },
      });

      await recordAuditLog({
        adminId: req.user!.id,
        action: 'UPDATE_STORE_SETTINGS',
        entityType: 'StoreSetting',
        entityId: setting.id,
        details: req.body,
        ipAddress: req.ip,
      });

      sendSuccess(res, updated, 'Store settings updated');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
