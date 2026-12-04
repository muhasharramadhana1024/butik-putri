import { NextFunction, Request, Response, Router } from 'express';
import { OrderStatus, PaymentStatus, UserRole, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as productService from '../services/product.service.js';
import { expireStaleReservations } from '../services/order.service.js';
import { adjustInventorySchema } from '../validators/catalog.validator.js';
import { NotFoundError } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate, requireRole(UserRole.ADMIN));

router.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalOrders,
      pendingOrders,
      totalCustomers,
      totalProducts,
      paidOrdersAgg,
      allVariants,
      recentOrders,
      popularProducts,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: OrderStatus.PENDING_PAYMENT } }),
      prisma.user.count({ where: { role: UserRole.CUSTOMER, deletedAt: null } }),
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.order.aggregate({
        where: {
          paidAt: { not: null },
          payment: { status: PaymentStatus.PAID },
        },
        _sum: { totalAmount: true },
      }),
      prisma.productVariant.findMany({
        where: { isActive: true, product: { deletedAt: null } },
        include: { product: { select: { id: true, name: true, slug: true } } },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: {
          user: {
            select: { email: true, profile: { select: { fullName: true } } },
          },
          payment: true,
        },
      }),
      prisma.product.findMany({
        where: { deletedAt: null },
        orderBy: { soldCount: 'desc' },
        take: 5,
        include: {
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        },
      }),
    ]);

    const lowStockVariants = allVariants
      .filter((v) => v.stock - v.reservedStock <= v.lowStockThreshold)
      .slice(0, 10);

    sendSuccess(res, {
      totalOrders,
      pendingOrders,
      totalCustomers,
      totalProducts,
      confirmedRevenue: Number(paidOrdersAgg._sum.totalAmount ?? 0),
      lowStockCount: lowStockVariants.length,
      lowStockVariants,
      recentOrders,
      popularProducts,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const startDate = req.query.startDate
      ? new Date(String(req.query.startDate))
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = req.query.endDate
      ? new Date(String(req.query.endDate))
      : new Date();
    const period = (req.query.period as string) || 'daily';

    const paidOrders = await prisma.order.findMany({
      where: {
        paidAt: { not: null, gte: startDate, lte: endDate },
        payment: { status: PaymentStatus.PAID },
      },
      include: {
        items: true,
      },
      orderBy: { paidAt: 'asc' },
    });

    const totalOrdersCount = await prisma.order.count({
      where: { createdAt: { gte: startDate, lte: endDate } },
    });

    const buckets = new Map<string, { label: string; orders: number; revenue: number }>();
    for (const order of paidOrders) {
      const dt = order.paidAt!;
      let key: string;
      if (period === 'annual') {
        key = String(dt.getFullYear());
      } else if (period === 'monthly') {
        key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      } else if (period === 'weekly') {
        const firstDay = new Date(dt);
        firstDay.setDate(dt.getDate() - dt.getDay());
        key = firstDay.toISOString().slice(0, 10);
      } else {
        key = dt.toISOString().slice(0, 10);
      }

      const existing = buckets.get(key) ?? { label: key, orders: 0, revenue: 0 };
      existing.orders += 1;
      existing.revenue += Number(order.totalAmount);
      buckets.set(key, existing);
    }

    const totalRevenue = paidOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0);

    const productPerf = new Map<
      string,
      { productId: string; name: string; unitsSold: number; revenue: number }
    >();
    for (const o of paidOrders) {
      for (const item of o.items) {
        const prev = productPerf.get(item.productId) ?? {
          productId: item.productId,
          name: item.productNameSnapshot,
          unitsSold: 0,
          revenue: 0,
        };
        prev.unitsSold += item.quantity;
        prev.revenue += Number(item.lineTotal);
        productPerf.set(item.productId, prev);
      }
    }

    sendSuccess(res, {
      startDate,
      endDate,
      period,
      confirmedPaidOrders: paidOrders.length,
      totalCreatedOrders: totalOrdersCount,
      confirmedRevenue: totalRevenue,
      series: Array.from(buckets.values()),
      bestSellingProducts: Array.from(productPerf.values()).sort(
        (a, b) => b.unitsSold - a.unitsSold
      ),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/customers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 20, 50);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const skip = (page - 1) * limit;

    const where = {
      role: UserRole.CUSTOMER,
      deletedAt: null,
      ...(search
        ? {
            OR: [
              { email: { contains: search } },
              { profile: { fullName: { contains: search } } },
            ],
          }
        : {}),
    };

    const [total, customers] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          status: true,
          emailVerified: true,
          createdAt: true,
          profile: {
            select: { fullName: true, phone: true, avatarUrl: true },
          },
          _count: { select: { orders: true } },
        },
      }),
    ]);

    sendPaginated(res, customers, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/customers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const customer = await prisma.user.findFirst({
      where: { id: String(req.params.id), role: UserRole.CUSTOMER, deletedAt: null },
      select: {
        id: true,
        email: true,
        status: true,
        createdAt: true,
        profile: true,
        addresses: { where: { deletedAt: null } },
        orders: {
          orderBy: { createdAt: 'desc' },
          include: { items: true, payment: true, shipment: true },
        },
      },
    });
    if (!customer) {
      throw new NotFoundError('Customer not found');
    }
    sendSuccess(res, customer);
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/customers/:id/status',
  validate({ body: z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.user.update({
        where: { id: String(req.params.id) },
        data: { status: req.body.status as UserStatus },
        select: { id: true, email: true, status: true },
      });

      await recordAuditLog({
        adminId: req.user!.id,
        action: 'UPDATE_CUSTOMER_STATUS',
        entityType: 'User',
        entityId: updated.id,
        details: { status: updated.status },
        ipAddress: req.ip,
      });

      sendSuccess(res, updated, 'Customer status updated');
    } catch (err) {
      next(err);
    }
  }
);

router.get('/inventory', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [variants, movements] = await Promise.all([
      prisma.productVariant.findMany({
        where: { product: { deletedAt: null } },
        orderBy: [{ stock: 'asc' }],
        include: {
          product: { select: { id: true, name: true, slug: true } },
        },
      }),
      prisma.inventoryMovement.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          variant: {
            select: {
              sku: true,
              size: true,
              color: true,
              product: { select: { name: true } },
            },
          },
          actor: { select: { email: true } },
        },
      }),
    ]);

    sendSuccess(res, { variants, movements });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/inventory/adjust',
  validate({ body: adjustInventorySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await productService.adjustVariantInventory(
        req.user!.id,
        req.body,
        req.ip
      );
      sendSuccess(res, updated, 'Inventory adjusted');
    } catch (err) {
      next(err);
    }
  }
);

router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const skip = (page - 1) * limit;

    const [total, logs] = await Promise.all([
      prisma.auditLog.count(),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          admin: {
            select: {
              email: true,
              profile: { select: { fullName: true } },
            },
          },
        },
      }),
    ]);

    sendPaginated(res, logs, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/orders/expire-stale', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const expiredCount = await expireStaleReservations();
    sendSuccess(res, { expiredCount }, `Processed ${expiredCount} expired reservation(s)`);
  } catch (err) {
    next(err);
  }
});

export default router;
