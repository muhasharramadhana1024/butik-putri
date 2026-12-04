import { NextFunction, Request, Response, Router } from 'express';
import * as cartService from '../services/cart.service.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { addCartItemSchema, updateCartItemSchema } from '../validators/cart.validator.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const voucherCode =
      typeof req.query.voucherCode === 'string' ? req.query.voucherCode : undefined;
    const cart = await cartService.getCart(req.user!.id, voucherCode);
    sendSuccess(res, cart);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/items',
  validate({ body: addCartItemSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cart = await cartService.addCartItem(
        req.user!.id,
        req.body.variantId,
        req.body.quantity
      );
      sendSuccess(res, cart, 'Item added to cart', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/items/:id',
  validate({ body: updateCartItemSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cart = await cartService.updateCartItem(
        req.user!.id,
        String(req.params.id),
        req.body.quantity
      );
      sendSuccess(res, cart, 'Cart updated');
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/items/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const cart = await cartService.removeCartItem(req.user!.id, String(req.params.id));
    sendSuccess(res, cart, 'Item removed from cart');
  } catch (err) {
    next(err);
  }
});

export default router;
