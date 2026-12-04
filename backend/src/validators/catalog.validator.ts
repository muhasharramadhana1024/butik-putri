import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  imageUrl: z.string().url().optional().nullable(),
  imagePublicId: z.string().optional().nullable(),
  isVisible: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

export const updateCategorySchema = createCategorySchema.partial();

export const productQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(12),
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  featured: z.enum(['true', 'false']).optional(),
  newArrival: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'popular']).default('newest'),
  includeHidden: z.enum(['true', 'false']).optional(),
});

export const variantInputSchema = z.object({
  id: z.string().optional(),
  size: z.string().trim().min(1).max(30),
  color: z.string().trim().min(1).max(40),
  colorHex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
  sku: z.string().trim().min(2).max(60),
  stock: z.coerce.number().int().min(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  isActive: z.boolean().default(true),
});

export const productImageInputSchema = z.object({
  imageUrl: z.string().url(),
  imagePublicId: z.string().optional().nullable(),
  altText: z.string().max(150).optional().nullable(),
  isPrimary: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const createProductSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(160),
  skuPrefix: z.string().trim().max(30).optional().nullable(),
  description: z.string().trim().min(10).max(5000),
  regularPrice: z.coerce.number().positive(),
  discountPrice: z.coerce.number().positive().optional().nullable(),
  isFeatured: z.boolean().default(false),
  isVisible: z.boolean().default(true),
  isNewArrival: z.boolean().default(true),
  images: z.array(productImageInputSchema).default([]),
  variants: z.array(variantInputSchema).min(1, 'At least one variant is required'),
}).refine(
  (data) => data.discountPrice == null || data.discountPrice < data.regularPrice,
  { message: 'Discount price must be lower than regular price', path: ['discountPrice'] }
);

export const updateProductSchema = z.object({
  categoryId: z.string().min(1).optional(),
  name: z.string().trim().min(2).max(160).optional(),
  skuPrefix: z.string().trim().max(30).optional().nullable(),
  description: z.string().trim().min(10).max(5000).optional(),
  regularPrice: z.coerce.number().positive().optional(),
  discountPrice: z.coerce.number().positive().optional().nullable(),
  isFeatured: z.boolean().optional(),
  isVisible: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  images: z.array(productImageInputSchema).optional(),
  variants: z.array(variantInputSchema).optional(),
});

export const adjustInventorySchema = z.object({
  variantId: z.string().min(1),
  type: z.enum(['STOCK_ADDITION', 'STOCK_REDUCTION', 'MANUAL_ADJUSTMENT']),
  quantity: z.coerce.number().int().refine((n) => n !== 0, 'Quantity change cannot be zero'),
  notes: z.string().trim().max(300).optional(),
});
