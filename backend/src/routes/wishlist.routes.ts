import { NextFunction, Request, Response, Router } from 'express';
import * as wishlistService from '../services/wishlist.service.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { wishlistToggleSchema } from '../validators/cart.validator.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await wishlistService.getWishlist(req.user!.id);
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  validate({ body: wishlistToggleSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await wishlistService.addToWishlist(req.user!.id, req.body.productId);
      sendSuccess(res, items, 'Added to wishlist', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:productId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await wishlistService.removeFromWishlist(
      req.user!.id,
      String(req.params.productId)
    );
    sendSuccess(res, items, 'Removed from wishlist');
  } catch (err) {
    next(err);
  }
});

export default router;
