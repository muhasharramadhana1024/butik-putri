import { NextFunction, Request, Response, Router } from 'express';
import { NotificationType, PaymentStatus, ShipmentStatus, UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate);

const updateShipmentSchema = z.object({
  courierName: z.string().trim().min(2).max(80).optional(),
  trackingNumber: z.string().trim().min(3).max(100).optional(),
  shippingCost: z.coerce.number().min(0).optional(),
  status: z.enum(['NOT_SHIPPED', 'PREPARING', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED']).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

router.get('/:orderId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: String(req.params.orderId) },
      include: { shipment: true },
    });
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (req.user!.role !== UserRole.ADMIN && order.userId !== req.user!.id) {
      throw new ForbiddenError('Access denied');
    }
    sendSuccess(res, order.shipment);
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/admin/:id',
  requireRole(UserRole.ADMIN),
  validate({ body: updateShipmentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const shipmentId = String(req.params.id);
      const shipment = await prisma.shipment.findUnique({
        where: { id: shipmentId },
        include: { order: { include: { payment: true } } },
      });

      if (!shipment) {
        throw new NotFoundError('Shipment record not found');
      }

      const targetStatus = req.body.status as ShipmentStatus | undefined;
      if (
        targetStatus &&
        targetStatus !== ShipmentStatus.NOT_SHIPPED &&
        (!shipment.order.paidAt || shipment.order.payment?.status !== PaymentStatus.PAID)
      ) {
        throw new BadRequestError(
          'Cannot prepare or ship an order before payment is confirmed.'
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        const resShip = await tx.shipment.update({
          where: { id: shipmentId },
          data: {
            courierName: req.body.courierName,
            trackingNumber: req.body.trackingNumber,
            shippingCost: req.body.shippingCost,
            status: targetStatus,
            notes: req.body.notes,
            ...(targetStatus === ShipmentStatus.SHIPPED && !shipment.shippedAt
              ? { shippedAt: new Date() }
              : {}),
            ...(targetStatus === ShipmentStatus.DELIVERED && !shipment.deliveredAt
              ? { deliveredAt: new Date() }
              : {}),
          },
        });

        if (req.body.shippingCost !== undefined) {
          const newTotal =
            Number(shipment.order.subtotal) -
            Number(shipment.order.discountAmount) +
            Number(req.body.shippingCost);
          await tx.order.update({
            where: { id: shipment.orderId },
            data: {
              shippingCost: req.body.shippingCost,
              totalAmount: Math.max(0, newTotal),
            },
          });
        }

        await tx.notification.create({
          data: {
            userId: shipment.order.userId,
            title: `Shipment Update for ${shipment.order.orderNumber}`,
            message: `Shipment status: ${(targetStatus ?? shipment.status).replace('_', ' ')}${
              req.body.trackingNumber ? ` • Tracking: ${req.body.trackingNumber}` : ''
            }`,
            type: NotificationType.SHIPMENT_UPDATE,
            linkUrl: `/dashboard/orders/${shipment.orderId}`,
          },
        });

        await recordAuditLog(
          {
            adminId: req.user!.id,
            action: 'UPDATE_SHIPMENT',
            entityType: 'Shipment',
            entityId: shipmentId,
            details: req.body,
            ipAddress: req.ip,
          },
          tx
        );

        return resShip;
      });

      sendSuccess(res, updated, 'Shipment updated');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
