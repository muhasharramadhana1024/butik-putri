import { NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import * as productService from '../services/product.service.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      category?: string;
      minPrice?: number;
      maxPrice?: number;
      featured?: 'true' | 'false';
      newArrival?: 'true' | 'false';
      sort: 'newest' | 'price_asc' | 'price_desc' | 'popular';
      includeHidden?: 'true' | 'false';
    };

    const includeHidden =
      req.user?.role === UserRole.ADMIN && q.includeHidden === 'true';

    const result = await productService.listProducts({
      ...q,
      includeHidden,
    });
    sendPaginated(res, result.items, result.pagination);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const includeHidden = req.user?.role === UserRole.ADMIN;
    const product = await productService.getProductByIdOrSlug(
      String(req.params.id),
      includeHidden
    );
    sendSuccess(res, product);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await productService.createProduct(
      req.user!.id,
      req.body,
      req.ip
    );
    sendSuccess(res, product, 'Product created', 201);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await productService.updateProduct(
      req.user!.id,
      String(req.params.id),
      req.body,
      req.ip
    );
    sendSuccess(res, product, 'Product updated');
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await productService.deleteProduct(req.user!.id, String(req.params.id), req.ip);
    sendSuccess(res, null, 'Product archived');
  } catch (err) {
    next(err);
  }
}
