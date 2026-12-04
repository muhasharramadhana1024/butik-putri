import { NextFunction, Request, Response, Router } from 'express';
import { NotificationType, UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { NotFoundError } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate);

const broadcastSchema = z.object({
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(1000),
  type: z.enum(['VOUCHER', 'ANNOUNCEMENT']).default('ANNOUNCEMENT'),
  linkUrl: z.string().trim().max(200).optional().nullable(),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: {
        OR: [{ userId: req.user!.id }, { userId: null }],
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    sendSuccess(res, { notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const notif = await prisma.notification.findFirst({
      where: {
        id: String(req.params.id),
        OR: [{ userId: req.user!.id }, { userId: null }],
      },
    });
    if (!notif) {
      throw new NotFoundError('Notification not found');
    }

    const updated = await prisma.notification.update({
      where: { id: notif.id },
      data: { isRead: true },
    });
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/admin/broadcast',
  requireRole(UserRole.ADMIN),
  validate({ body: broadcastSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customers = await prisma.user.findMany({
        where: { role: UserRole.CUSTOMER, deletedAt: null },
        select: { id: true },
      });

      if (customers.length > 0) {
        await prisma.notification.createMany({
          data: customers.map((c) => ({
            userId: c.id,
            title: req.body.title,
            message: req.body.message,
            type: req.body.type as NotificationType,
            linkUrl: req.body.linkUrl ?? null,
          })),
        });
      }

      await recordAuditLog({
        adminId: req.user!.id,
        action: 'BROADCAST_NOTIFICATION',
        entityType: 'Notification',
        entityId: 'broadcast',
        details: { title: req.body.title, recipientCount: customers.length },
        ipAddress: req.ip,
      });

      sendSuccess(res, { recipientCount: customers.length }, 'Announcement sent', 201);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
