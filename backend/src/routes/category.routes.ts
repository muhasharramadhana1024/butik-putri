import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as categoryController from '../controllers/category.controller.js';
import { authenticate, optionalAuth, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createCategorySchema,
  updateCategorySchema,
} from '../validators/catalog.validator.js';

const router = Router();

router.get('/', optionalAuth, categoryController.list);
router.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: createCategorySchema }),
  categoryController.create
);
router.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate({ body: updateCategorySchema }),
  categoryController.update
);
router.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  categoryController.remove
);

export default router;
