import { InventoryMovementType, Prisma, ReviewStatus } from '@prisma/client';
import { prisma } from '../config/database.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';
import { recordAuditLog } from '../utils/audit.js';

export interface ProductQueryInput {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  featured?: 'true' | 'false';
  newArrival?: 'true' | 'false';
  sort: 'newest' | 'price_asc' | 'price_desc' | 'popular';
  includeHidden?: boolean;
}

export async function listProducts(query: ProductQueryInput) {
  const where: Prisma.ProductWhereInput = {
    deletedAt: null,
    ...(query.includeHidden ? {} : { isVisible: true }),
    ...(query.featured === 'true' ? { isFeatured: true } : {}),
    ...(query.newArrival === 'true' ? { isNewArrival: true } : {}),
  };

  if (query.category) {
    where.category = {
      OR: [{ slug: query.category }, { id: query.category }],
      deletedAt: null,
    };
  }

  if (query.search) {
    where.OR = [
      { name: { contains: query.search } },
      { description: { contains: query.search } },
      { category: { name: { contains: query.search } } },
    ];
  }

  if (query.minPrice != null || query.maxPrice != null) {
    where.regularPrice = {
      ...(query.minPrice != null ? { gte: query.minPrice } : {}),
      ...(query.maxPrice != null ? { lte: query.maxPrice } : {}),
    };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.sort === 'price_asc'
      ? [{ regularPrice: 'asc' }]
      : query.sort === 'price_desc'
      ? [{ regularPrice: 'desc' }]
      : query.sort === 'popular'
      ? [{ soldCount: 'desc' }, { createdAt: 'desc' }]
      : [{ createdAt: 'desc' }];

  const skip = (query.page - 1) * query.limit;

  const [total, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        variants: {
          where: { isActive: true },
          orderBy: [{ size: 'asc' }, { color: 'asc' }],
        },
        _count: {
          select: {
            reviews: { where: { status: ReviewStatus.APPROVED } },
          },
        },
      },
    }),
  ]);

  return {
    items: items.map((p) => ({
      ...p,
      availableStock: p.variants.reduce(
        (sum, v) => sum + Math.max(0, v.stock - v.reservedStock),
        0
      ),
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getProductByIdOrSlug(idOrSlug: string, includeHidden = false) {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      deletedAt: null,
      ...(includeHidden ? {} : { isVisible: true }),
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
      variants: {
        where: includeHidden ? {} : { isActive: true },
        orderBy: [{ size: 'asc' }, { color: 'asc' }],
      },
      reviews: {
        where: { status: ReviewStatus.APPROVED },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          user: {
            select: {
              id: true,
              profile: { select: { fullName: true, avatarUrl: true } },
            },
          },
          images: true,
        },
      },
    },
  });

  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const related = await prisma.product.findMany({
    where: {
      categoryId: product.categoryId,
      id: { not: product.id },
      deletedAt: null,
      isVisible: true,
    },
    take: 4,
    orderBy: { soldCount: 'desc' },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 2 },
      variants: { where: { isActive: true } },
    },
  });

  const avgRating =
    product.reviews.length > 0
      ? Number(
          (
            product.reviews.reduce((sum, r) => sum + r.rating, 0) /
            product.reviews.length
          ).toFixed(1)
        )
      : 0;

  return {
    ...product,
    averageRating: avgRating,
    reviewCount: product.reviews.length,
    variants: product.variants.map((v) => ({
      ...v,
      availableStock: Math.max(0, v.stock - v.reservedStock),
    })),
    relatedProducts: related,
  };
}

export async function createProduct(
  adminId: string,
  input: {
    categoryId: string;
    name: string;
    skuPrefix?: string | null;
    description: string;
    regularPrice: number;
    discountPrice?: number | null;
    isFeatured: boolean;
    isVisible: boolean;
    isNewArrival: boolean;
    images: Array<{
      imageUrl: string;
      imagePublicId?: string | null;
      altText?: string | null;
      isPrimary: boolean;
      sortOrder: number;
    }>;
    variants: Array<{
      size: string;
      color: string;
      colorHex?: string | null;
      sku: string;
      stock: number;
      lowStockThreshold: number;
      isActive: boolean;
    }>;
  },
  ipAddress?: string
) {
  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, deletedAt: null },
  });
  if (!category) {
    throw new NotFoundError('Selected category does not exist');
  }

  const baseSlug = slugify(input.name);
  const existingSlug = await prisma.product.findUnique({ where: { slug: baseSlug } });
  const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        categoryId: input.categoryId,
        name: input.name,
        slug,
        skuPrefix: input.skuPrefix ?? null,
        description: input.description,
        regularPrice: input.regularPrice,
        discountPrice: input.discountPrice ?? null,
        isFeatured: input.isFeatured,
        isVisible: input.isVisible,
        isNewArrival: input.isNewArrival,
        images: {
          create: input.images.map((img, idx) => ({
            imageUrl: img.imageUrl,
            imagePublicId: img.imagePublicId ?? null,
            altText: img.altText ?? input.name,
            isPrimary: img.isPrimary || idx === 0,
            sortOrder: img.sortOrder ?? idx,
          })),
        },
        variants: {
          create: input.variants.map((v) => ({
            size: v.size,
            color: v.color,
            colorHex: v.colorHex ?? null,
            sku: v.sku,
            stock: v.stock,
            reservedStock: 0,
            lowStockThreshold: v.lowStockThreshold,
            isActive: v.isActive,
          })),
        },
      },
      include: {
        images: true,
        variants: true,
        category: true,
      },
    });

    for (const v of created.variants) {
      if (v.stock > 0) {
        await tx.inventoryMovement.create({
          data: {
            variantId: v.id,
            actorId: adminId,
            type: InventoryMovementType.INITIAL_STOCK,
            quantityChange: v.stock,
            previousStock: 0,
            newStock: v.stock,
            previousReserved: 0,
            newReserved: 0,
            notes: `Initial stock for ${created.name} (${v.size} / ${v.color})`,
          },
        });
      }
    }

    await recordAuditLog(
      {
        adminId,
        action: 'CREATE_PRODUCT',
        entityType: 'Product',
        entityId: created.id,
        details: { name: created.name, variantCount: created.variants.length },
        ipAddress,
      },
      tx
    );

    return created;
  });

  return product;
}

export async function updateProduct(
  adminId: string,
  productId: string,
  input: {
    categoryId?: string;
    name?: string;
    skuPrefix?: string | null;
    description?: string;
    regularPrice?: number;
    discountPrice?: number | null;
    isFeatured?: boolean;
    isVisible?: boolean;
    isNewArrival?: boolean;
    images?: Array<{
      imageUrl: string;
      imagePublicId?: string | null;
      altText?: string | null;
      isPrimary: boolean;
      sortOrder: number;
    }>;
    variants?: Array<{
      id?: string;
      size: string;
      color: string;
      colorHex?: string | null;
      sku: string;
      stock: number;
      lowStockThreshold: number;
      isActive: boolean;
    }>;
  },
  ipAddress?: string
) {
  const existing = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    include: { variants: true },
  });
  if (!existing) {
    throw new NotFoundError('Product not found');
  }

  const effectiveRegular = input.regularPrice ?? Number(existing.regularPrice);
  if (input.discountPrice != null && input.discountPrice >= effectiveRegular) {
    throw new BadRequestError('Discount price must be lower than regular price');
  }

  let slug = existing.slug;
  if (input.name && input.name !== existing.name) {
    const candidate = slugify(input.name);
    const conflict = await prisma.product.findFirst({
      where: { slug: candidate, id: { not: productId } },
    });
    slug = conflict ? `${candidate}-${Date.now().toString(36)}` : candidate;
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id: productId },
      data: {
        categoryId: input.categoryId,
        name: input.name,
        slug,
        skuPrefix: input.skuPrefix,
        description: input.description,
        regularPrice: input.regularPrice,
        discountPrice: input.discountPrice,
        isFeatured: input.isFeatured,
        isVisible: input.isVisible,
        isNewArrival: input.isNewArrival,
      },
    });

    if (input.images) {
      await tx.productImage.deleteMany({ where: { productId } });
      if (input.images.length > 0) {
        await tx.productImage.createMany({
          data: input.images.map((img, idx) => ({
            productId,
            imageUrl: img.imageUrl,
            imagePublicId: img.imagePublicId ?? null,
            altText: img.altText ?? input.name ?? existing.name,
            isPrimary: img.isPrimary || idx === 0,
            sortOrder: img.sortOrder ?? idx,
          })),
        });
      }
    }

    if (input.variants) {
      for (const v of input.variants) {
        if (v.id) {
          const prev = existing.variants.find((ev) => ev.id === v.id);
          if (prev) {
            if (v.stock < prev.reservedStock) {
              throw new BadRequestError(
                `Stock for ${v.sku} cannot be less than currently reserved stock (${prev.reservedStock})`
              );
            }
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                size: v.size,
                color: v.color,
                colorHex: v.colorHex ?? null,
                sku: v.sku,
                stock: v.stock,
                lowStockThreshold: v.lowStockThreshold,
                isActive: v.isActive,
              },
            });
            if (v.stock !== prev.stock) {
              await tx.inventoryMovement.create({
                data: {
                  variantId: v.id,
                  actorId: adminId,
                  type: InventoryMovementType.MANUAL_ADJUSTMENT,
                  quantityChange: v.stock - prev.stock,
                  previousStock: prev.stock,
                  newStock: v.stock,
                  previousReserved: prev.reservedStock,
                  newReserved: prev.reservedStock,
                  notes: 'Stock updated via product edit',
                },
              });
            }
          }
        } else {
          const createdVar = await tx.productVariant.create({
            data: {
              productId,
              size: v.size,
              color: v.color,
              colorHex: v.colorHex ?? null,
              sku: v.sku,
              stock: v.stock,
              reservedStock: 0,
              lowStockThreshold: v.lowStockThreshold,
              isActive: v.isActive,
            },
          });
          if (v.stock > 0) {
            await tx.inventoryMovement.create({
              data: {
                variantId: createdVar.id,
                actorId: adminId,
                type: InventoryMovementType.INITIAL_STOCK,
                quantityChange: v.stock,
                previousStock: 0,
                newStock: v.stock,
                previousReserved: 0,
                newReserved: 0,
                notes: 'New variant added',
              },
            });
          }
        }
      }
    }

    await recordAuditLog(
      {
        adminId,
        action: 'UPDATE_PRODUCT',
        entityType: 'Product',
        entityId: productId,
        details: { name: input.name ?? existing.name },
        ipAddress,
      },
      tx
    );

    return tx.product.findUnique({
      where: { id: productId },
      include: {
        category: true,
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        variants: { orderBy: [{ size: 'asc' }, { color: 'asc' }] },
      },
    });
  });

  return updated;
}

export async function deleteProduct(adminId: string, productId: string, ipAddress?: string) {
  const existing = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
  });
  if (!existing) {
    throw new NotFoundError('Product not found');
  }

  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id: productId },
      data: { deletedAt: new Date(), isVisible: false },
    });

    await recordAuditLog(
      {
        adminId,
        action: 'ARCHIVE_PRODUCT',
        entityType: 'Product',
        entityId: productId,
        details: { name: existing.name },
        ipAddress,
      },
      tx
    );
  });
}

export async function adjustVariantInventory(
  adminId: string,
  input: {
    variantId: string;
    type: 'STOCK_ADDITION' | 'STOCK_REDUCTION' | 'MANUAL_ADJUSTMENT';
    quantity: number;
    notes?: string;
  },
  ipAddress?: string
) {
  return prisma.$transaction(async (tx) => {
    // Lock variant row inside transaction to prevent concurrent stock races
    await tx.$queryRaw`SELECT id FROM ProductVariant WHERE id = ${input.variantId} FOR UPDATE`;

    const variant = await tx.productVariant.findUnique({
      where: { id: input.variantId },
      include: { product: { select: { name: true } } },
    });
    if (!variant) {
      throw new NotFoundError('Product variant not found');
    }

    const delta =
      input.type === 'STOCK_REDUCTION' ? -Math.abs(input.quantity) : input.quantity;
    const newStock = variant.stock + delta;

    if (newStock < 0) {
      throw new BadRequestError('Stock cannot become negative');
    }
    if (newStock < variant.reservedStock) {
      throw new BadRequestError(
        `Cannot reduce stock below reserved stock (${variant.reservedStock})`
      );
    }

    const updated = await tx.productVariant.update({
      where: { id: variant.id },
      data: { stock: newStock },
    });

    await tx.inventoryMovement.create({
      data: {
        variantId: variant.id,
        actorId: adminId,
        type: input.type as InventoryMovementType,
        quantityChange: delta,
        previousStock: variant.stock,
        newStock,
        previousReserved: variant.reservedStock,
        newReserved: variant.reservedStock,
        notes: input.notes ?? `${input.type} by administrator`,
      },
    });

    await recordAuditLog(
      {
        adminId,
        action: 'ADJUST_INVENTORY',
        entityType: 'ProductVariant',
        entityId: variant.id,
        details: {
          sku: variant.sku,
          previousStock: variant.stock,
          newStock,
          delta,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}
