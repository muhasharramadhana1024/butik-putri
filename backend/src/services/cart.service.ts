import { prisma } from '../config/database.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { validateVoucherForUser } from './voucher.service.js';

async function getOrCreateCart(userId: string) {
  let cart = await prisma.cart.findUnique({ where: { userId } });
  if (!cart) {
    cart = await prisma.cart.create({ data: { userId } });
  }
  return cart;
}

export async function getCart(userId: string, voucherCode?: string) {
  const cart = await getOrCreateCart(userId);
  const items = await prisma.cartItem.findMany({
    where: { cartId: cart.id },
    orderBy: { createdAt: 'desc' },
    include: {
      variant: {
        include: {
          product: {
            include: {
              images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
            },
          },
        },
      },
    },
  });

  const enrichedItems = items.map((item) => {
    const product = item.variant.product;
    const unitPrice = Number(product.discountPrice ?? product.regularPrice);
    const availableStock = Math.max(0, item.variant.stock - item.variant.reservedStock);
    return {
      id: item.id,
      variantId: item.variantId,
      quantity: item.quantity,
      unitPrice,
      lineTotal: unitPrice * item.quantity,
      availableStock,
      isAvailable:
        !product.deletedAt &&
        product.isVisible &&
        item.variant.isActive &&
        availableStock >= item.quantity,
      variant: {
        id: item.variant.id,
        size: item.variant.size,
        color: item.variant.color,
        colorHex: item.variant.colorHex,
        sku: item.variant.sku,
      },
      product: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        regularPrice: Number(product.regularPrice),
        discountPrice: product.discountPrice ? Number(product.discountPrice) : null,
        imageUrl: product.images[0]?.imageUrl ?? null,
      },
    };
  });

  const subtotal = enrichedItems.reduce((sum, i) => sum + i.lineTotal, 0);
  let discountAmount = 0;
  let appliedVoucher: { code: string; description: string | null } | null = null;
  let voucherError: string | null = null;

  if (voucherCode && subtotal > 0) {
    try {
      const validated = await validateVoucherForUser(voucherCode, userId, subtotal);
      discountAmount = validated.discountAmount;
      appliedVoucher = {
        code: validated.voucher.code,
        description: validated.voucher.description,
      };
    } catch (err) {
      voucherError = (err as Error).message;
    }
  }

  return {
    id: cart.id,
    items: enrichedItems,
    itemCount: enrichedItems.reduce((sum, i) => sum + i.quantity, 0),
    subtotal,
    discountAmount,
    totalAmount: Math.max(0, subtotal - discountAmount),
    appliedVoucher,
    voucherError,
  };
}

export async function addCartItem(userId: string, variantId: string, quantity: number) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true },
  });

  if (
    !variant ||
    !variant.isActive ||
    variant.product.deletedAt ||
    !variant.product.isVisible
  ) {
    throw new NotFoundError('Selected product variant is unavailable');
  }

  const availableStock = Math.max(0, variant.stock - variant.reservedStock);
  const cart = await getOrCreateCart(userId);
  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
  });

  const targetQty = (existing?.quantity ?? 0) + quantity;
  if (targetQty > availableStock) {
    throw new BadRequestError(
      `Only ${availableStock} unit(s) available for ${variant.product.name} (${variant.size} / ${variant.color})`
    );
  }

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: targetQty },
    });
  } else {
    await prisma.cartItem.create({
      data: { cartId: cart.id, variantId, quantity: targetQty },
    });
  }

  return getCart(userId);
}

export async function updateCartItem(userId: string, itemId: string, quantity: number) {
  const cart = await getOrCreateCart(userId);
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
    include: { variant: true },
  });

  if (!item) {
    throw new NotFoundError('Cart item not found');
  }

  const availableStock = Math.max(0, item.variant.stock - item.variant.reservedStock);
  if (quantity > availableStock) {
    throw new BadRequestError(`Only ${availableStock} unit(s) currently available`);
  }

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity },
  });

  return getCart(userId);
}

export async function removeCartItem(userId: string, itemId: string) {
  const cart = await getOrCreateCart(userId);
  const deleted = await prisma.cartItem.deleteMany({
    where: { id: itemId, cartId: cart.id },
  });
  if (deleted.count === 0) {
    throw new NotFoundError('Cart item not found');
  }
  return getCart(userId);
}
