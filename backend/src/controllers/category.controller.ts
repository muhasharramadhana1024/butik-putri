import { NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import * as categoryService from '../services/category.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const includeHidden =
      req.user?.role === UserRole.ADMIN && req.query.includeHidden === 'true';
    const categories = await categoryService.listCategories(includeHidden);
    sendSuccess(res, categories);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await categoryService.createCategory(
      req.user!.id,
      req.body,
      req.ip
    );
    sendSuccess(res, category, 'Category created', 201);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await categoryService.updateCategory(
      req.user!.id,
      String(req.params.id),
      req.body,
      req.ip
    );
    sendSuccess(res, category, 'Category updated');
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await categoryService.deleteCategory(req.user!.id, String(req.params.id), req.ip);
    sendSuccess(res, null, 'Category deleted');
  } catch (err) {
    next(err);
  }
}
