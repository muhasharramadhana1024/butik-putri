import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as productController from '../controllers/product.controller.js';
import { authenticate, optionalAuth, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createProductSchema,
  productQuerySchema,
  updateProductSchema,
} from '../validators/catalog.validator.js';

const router = Router();

router.get('/', optionalAuth, validate({ query: productQuerySchema }), productController.list);
router.get('/:id', optionalAuth, productController.getOne);
router.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: createProductSchema }),
  productController.create
);
router.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: updateProductSchema }),
  productController.update
);
router.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  productController.remove
);

export default router;
