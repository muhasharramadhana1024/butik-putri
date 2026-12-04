import { NextFunction, Request, Response, Router } from 'express';
import { OrderStatus, PaymentStatus, ReviewStatus, UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

const router = Router();

const createReviewSchema = z.object({
  orderItemId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(2000),
});

const moderateReviewSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'HIDDEN']),
});

router.get('/public/featured', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { status: ReviewStatus.APPROVED, rating: { gte: 4 } },
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        user: {
          select: {
            profile: { select: { fullName: true, avatarUrl: true } },
          },
        },
        product: { select: { id: true, name: true, slug: true } },
      },
    });
    sendSuccess(res, reviews);
  } catch (err) {
    next(err);
  }
});

router.get('/product/:productId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const skip = (page - 1) * limit;

    const where = {
      productId: String(req.params.productId),
      status: ReviewStatus.APPROVED,
    };

    const [total, items] = await Promise.all([
      prisma.review.count({ where }),
      prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              profile: { select: { fullName: true, avatarUrl: true } },
            },
          },
          images: true,
        },
      }),
    ]);

    sendPaginated(res, items, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  validate({ body: createReviewSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orderItem = await prisma.orderItem.findUnique({
        where: { id: req.body.orderItemId },
        include: {
          order: { include: { payment: true } },
          review: true,
        },
      });

      if (!orderItem) {
        throw new NotFoundError('Purchased item not found');
      }
      if (orderItem.order.userId !== req.user!.id) {
        throw new ForbiddenError('You can only review your own purchases');
      }
      if (
        orderItem.order.status !== OrderStatus.COMPLETED ||
        !orderItem.order.paidAt ||
        orderItem.order.payment?.status !== PaymentStatus.PAID
      ) {
        throw new BadRequestError(
          'Only completed and paid orders are eligible for product reviews'
        );
      }
      if (orderItem.review) {
        throw new ConflictError('You have already reviewed this purchase');
      }

      const review = await prisma.review.create({
        data: {
          userId: req.user!.id,
          productId: orderItem.productId,
          orderId: orderItem.orderId,
          orderItemId: orderItem.id,
          rating: req.body.rating,
          comment: req.body.comment,
          status: ReviewStatus.APPROVED,
        },
      });

      sendSuccess(res, review, 'Thank you for your review', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/admin/all',
  authenticate,
  requireRole(UserRole.ADMIN),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const reviews = await prisma.review.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              email: true,
              profile: { select: { fullName: true } },
            },
          },
          product: { select: { id: true, name: true, slug: true } },
        },
      });
      sendSuccess(res, reviews);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/admin/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: moderateReviewSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const review = await prisma.review.update({
        where: { id: String(req.params.id) },
        data: { status: req.body.status },
      });

      await recordAuditLog({
        adminId: req.user!.id,
        action: 'MODERATE_REVIEW',
        entityType: 'Review',
        entityId: review.id,
        details: { status: req.body.status },
        ipAddress: req.ip,
      });

      sendSuccess(res, review, 'Review status updated');
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/admin/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await prisma.review.delete({ where: { id: String(req.params.id) } });
      await recordAuditLog({
        adminId: req.user!.id,
        action: 'DELETE_REVIEW',
        entityType: 'Review',
        entityId: String(req.params.id),
        ipAddress: req.ip,
      });
      sendSuccess(res, null, 'Review deleted');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
