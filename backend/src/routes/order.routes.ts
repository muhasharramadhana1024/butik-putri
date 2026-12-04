import { NextFunction, Request, Response, Router } from 'express';
import { OrderStatus, UserRole } from '@prisma/client';
import * as orderService from '../services/order.service.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { checkoutSchema, updateOrderStatusSchema } from '../validators/order.validator.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate);

router.post(
  '/checkout',
  validate({ body: checkoutSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await orderService.checkoutOrder(req.user!.id, req.body);
      sendSuccess(res, result, result.paymentNotice, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 10, 50);

    if (req.user!.role === UserRole.ADMIN && req.query.scope === 'all') {
      const status = req.query.status as OrderStatus | undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const result = await orderService.listAllOrdersAdmin(page, limit, status, search);
      sendPaginated(res, result.items, result.pagination);
      return;
    }

    const result = await orderService.listOrdersForCustomer(req.user!.id, page, limit);
    sendPaginated(res, result.items, result.pagination);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const order = await orderService.getOrderById(
      String(req.params.id),
      req.user!.id,
      req.user!.role === UserRole.ADMIN
    );
    sendSuccess(res, order);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const order = await orderService.cancelOrder(
      String(req.params.id),
      req.user!.id,
      req.user!.role === UserRole.ADMIN,
      req.ip
    );
    sendSuccess(res, order, 'Order cancelled and reserved stock released');
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/status',
  requireRole(UserRole.ADMIN),
  validate({ body: updateOrderStatusSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = await orderService.updateOrderStatusAdmin(
        req.user!.id,
        String(req.params.id),
        req.body.status,
        req.ip
      );
      sendSuccess(res, order, 'Order status updated');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
