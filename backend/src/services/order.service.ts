import {
  InventoryMovementType,
  NotificationType,
  OrderStatus,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { validateVoucherForUser } from './voucher.service.js';

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `BP-${y}${m}${d}-${rand}`;
}

export interface CheckoutInput {
  addressId?: string;
  shippingAddress?: {
    recipientName: string;
    phone: string;
    province: string;
    city: string;
    district: string;
    village: string;
    postalCode: string;
    streetAddress: string;
    deliveryInstructions?: string;
  };
  voucherCode?: string;
  shippingNotes?: string;
}

export async function checkoutOrder(userId: string, input: CheckoutInput) {
  const result = await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          orderBy: { variantId: 'asc' },
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestError('Your shopping cart is empty');
    }

    // Resolve shipping address
    let shipping = input.shippingAddress;
    if (input.addressId) {
      const addr = await tx.address.findFirst({
        where: { id: input.addressId, userId, deletedAt: null },
      });
      if (!addr) {
        throw new NotFoundError('Selected delivery address not found');
      }
      shipping = {
        recipientName: addr.recipientName,
        phone: addr.phone,
        province: addr.province,
        city: addr.city,
        district: addr.district,
        village: addr.village,
        postalCode: addr.postalCode,
        streetAddress: addr.streetAddress,
        deliveryInstructions: addr.deliveryInstructions ?? undefined,
      };
    }

    if (!shipping) {
      throw new BadRequestError('Delivery address is required');
    }

    // Lock variants in deterministic order to prevent deadlocks & overselling
    const lockedVariants = new Map<
      string,
      {
        id: string;
        stock: number;
        reservedStock: number;
        size: string;
        color: string;
        sku: string;
        isActive: boolean;
        productId: string;
        productName: string;
        unitPrice: number;
      }
    >();

    for (const item of cart.items) {
      await tx.$queryRaw`SELECT id FROM ProductVariant WHERE id = ${item.variantId} FOR UPDATE`;

      const freshVariant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
        include: { product: true },
      });

      if (
        !freshVariant ||
        !freshVariant.isActive ||
        freshVariant.product.deletedAt ||
        !freshVariant.product.isVisible
      ) {
        throw new BadRequestError(
          `Product "${item.variant.product.name}" (${item.variant.size}/${item.variant.color}) is no longer available`
        );
      }

      const available = freshVariant.stock - freshVariant.reservedStock;
      if (available < item.quantity) {
        throw new BadRequestError(
          `Insufficient stock for "${freshVariant.product.name}" (${freshVariant.size}/${freshVariant.color}). Available: ${Math.max(0, available)}`
        );
      }

      const unitPrice = Number(
        freshVariant.product.discountPrice ?? freshVariant.product.regularPrice
      );

      lockedVariants.set(item.variantId, {
        id: freshVariant.id,
        stock: freshVariant.stock,
        reservedStock: freshVariant.reservedStock,
        size: freshVariant.size,
        color: freshVariant.color,
        sku: freshVariant.sku,
        isActive: freshVariant.isActive,
        productId: freshVariant.product.id,
        productName: freshVariant.product.name,
        unitPrice,
      });
    }

    let subtotal = 0;
    const orderItemsData: Array<{
      productId: string;
      variantId: string;
      productNameSnapshot: string;
      variantSizeSnapshot: string;
      variantColorSnapshot: string;
      skuSnapshot: string;
      unitPriceSnapshot: number;
      quantity: number;
      lineTotal: number;
    }> = [];

    for (const item of cart.items) {
      const v = lockedVariants.get(item.variantId)!;
      const lineTotal = v.unitPrice * item.quantity;
      subtotal += lineTotal;
      orderItemsData.push({
        productId: v.productId,
        variantId: v.id,
        productNameSnapshot: v.productName,
        variantSizeSnapshot: v.size,
        variantColorSnapshot: v.color,
        skuSnapshot: v.sku,
        unitPriceSnapshot: v.unitPrice,
        quantity: item.quantity,
        lineTotal,
      });
    }

    // Voucher validation
    let voucherId: string | null = null;
    let discountAmount = 0;
    if (input.voucherCode) {
      const validated = await validateVoucherForUser(
        input.voucherCode,
        userId,
        subtotal,
        tx
      );
      voucherId = validated.voucher.id;
      discountAmount = validated.discountAmount;

      await tx.voucher.update({
        where: { id: voucherId },
        data: { usedCount: { increment: 1 } },
      });
    }

    const totalAmount = Math.max(0, subtotal - discountAmount);

    // Determine reservation duration from StoreSetting or env default (24h)
    const setting = await tx.storeSetting.findFirst();
    const reservationHours =
      setting?.defaultReservationHours ?? env.DEFAULT_RESERVATION_HOURS;
    const reservationExpiresAt = new Date(
      Date.now() + reservationHours * 60 * 60 * 1000
    );

    const combinedNotes = [shipping.deliveryInstructions, input.shippingNotes]
      .filter(Boolean)
      .join(' | ');

    const order = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        voucherId,
        status: OrderStatus.PENDING_PAYMENT,
        subtotal,
        discountAmount,
        shippingCost: 0,
        totalAmount,
        shippingRecipient: shipping.recipientName,
        shippingPhone: shipping.phone,
        shippingProvince: shipping.province,
        shippingCity: shipping.city,
        shippingDistrict: shipping.district,
        shippingVillage: shipping.village,
        shippingPostalCode: shipping.postalCode,
        shippingStreet: shipping.streetAddress,
        shippingNotes: combinedNotes || null,
        reservationExpiresAt,
        items: {
          create: orderItemsData,
        },
        payment: {
          create: {
            status: PaymentStatus.UNAVAILABLE,
            amount: totalAmount,
            currency: 'IDR',
            metadataJson: {
              notice:
                'Payment gateway is currently pending selection. No active payment method is enabled.',
            },
          },
        },
        shipment: {
          create: {
            status: 'NOT_SHIPPED',
            shippingCost: 0,
          },
        },
      },
      include: {
        items: true,
        payment: true,
        shipment: true,
      },
    });

    if (voucherId) {
      await tx.voucherUsage.create({
        data: {
          voucherId,
          userId,
          orderId: order.id,
          discountApplied: discountAmount,
        },
      });
    }

    // Reserve stock & log inventory movement
    for (const item of cart.items) {
      const v = lockedVariants.get(item.variantId)!;
      const newReserved = v.reservedStock + item.quantity;

      await tx.productVariant.update({
        where: { id: v.id },
        data: { reservedStock: newReserved },
      });

      await tx.inventoryMovement.create({
        data: {
          variantId: v.id,
          orderId: order.id,
          actorId: userId,
          type: InventoryMovementType.RESERVED,
          quantityChange: item.quantity,
          previousStock: v.stock,
          newStock: v.stock,
          previousReserved: v.reservedStock,
          newReserved,
          notes: `Reserved for order ${order.orderNumber}`,
        },
      });
    }

    // Clear cart
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    // Notify customer
    await tx.notification.create({
      data: {
        userId,
        title: `Order ${order.orderNumber} Created`,
        message:
          'Your order has been created successfully. Payment options are currently being prepared. Your order will be processed once a payment method becomes available and payment is confirmed.',
        type: NotificationType.ORDER_CREATED,
        linkUrl: `/dashboard/orders/${order.id}`,
      },
    });

    return order;
  });

  return {
    order: result,
    paymentNotice:
      'Your order has been created successfully. Payment options are currently being prepared. Your order will be processed once a payment method becomes available and payment is confirmed.',
  };
}

export async function expireStaleReservations(): Promise<number> {
  const now = new Date();
  const expiredOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDING_PAYMENT,
      reservationExpiresAt: { lt: now },
    },
    select: { id: true },
    take: 50,
  });

  let expiredCount = 0;

  for (const candidate of expiredOrders) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${candidate.id} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: candidate.id },
        include: { items: true },
      });

      if (!order || order.status !== OrderStatus.PENDING_PAYMENT) {
        return;
      }

      for (const item of order.items) {
        await tx.$queryRaw`SELECT id FROM ProductVariant WHERE id = ${item.variantId} FOR UPDATE`;
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
        });
        if (!variant) continue;

        const releaseQty = Math.min(item.quantity, variant.reservedStock);
        const newReserved = variant.reservedStock - releaseQty;

        await tx.productVariant.update({
          where: { id: variant.id },
          data: { reservedStock: newReserved },
        });

        await tx.inventoryMovement.create({
          data: {
            variantId: variant.id,
            orderId: order.id,
            type: InventoryMovementType.RELEASED,
            quantityChange: -releaseQty,
            previousStock: variant.stock,
            newStock: variant.stock,
            previousReserved: variant.reservedStock,
            newReserved,
            notes: `Reservation expired for order ${order.orderNumber}`,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.EXPIRED,
          expiredAt: now,
        },
      });

      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: { status: PaymentStatus.EXPIRED },
      });

      await tx.notification.create({
        data: {
          userId: order.userId,
          title: `Order ${order.orderNumber} Expired`,
          message:
            'Your stock reservation period has ended and the reserved items have been released.',
          type: NotificationType.ORDER_STATUS,
          linkUrl: `/dashboard/orders/${order.id}`,
        },
      });

      expiredCount += 1;
    });
  }

  return expiredCount;
}

export async function listOrdersForCustomer(userId: string, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  const [total, items] = await Promise.all([
    prisma.order.count({ where: { userId } }),
    prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        items: {
          include: {
            review: { select: { id: true, rating: true } },
            product: {
              select: {
                slug: true,
                images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
              },
            },
          },
        },
        payment: true,
        shipment: true,
      },
    }),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function listAllOrdersAdmin(
  page = 1,
  limit = 20,
  status?: OrderStatus,
  search?: string
) {
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search } },
            { shippingRecipient: { contains: search } },
            { user: { email: { contains: search } } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;
  const [total, items] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: { select: { fullName: true } },
          },
        },
        items: true,
        payment: true,
        shipment: true,
      },
    }),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getOrderById(
  orderId: string,
  requesterId: string,
  isAdmin: boolean
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          profile: { select: { fullName: true, phone: true } },
        },
      },
      items: {
        include: {
          review: true,
          product: {
            select: {
              slug: true,
              images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
            },
          },
        },
      },
      payment: true,
      shipment: true,
      voucher: { select: { code: true, description: true } },
    },
  });

  if (!order) {
    throw new NotFoundError('Order not found');
  }

  if (!isAdmin && order.userId !== requesterId) {
    throw new ForbiddenError('You do not have access to this order');
  }

  return order;
}

export async function cancelOrder(
  orderId: string,
  requesterId: string,
  isAdmin: boolean,
  ipAddress?: string
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (!isAdmin && order.userId !== requesterId) {
      throw new ForbiddenError('You do not have permission to cancel this order');
    }
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw new BadRequestError('Only pending-payment orders can be cancelled');
    }

    for (const item of order.items) {
      await tx.$queryRaw`SELECT id FROM ProductVariant WHERE id = ${item.variantId} FOR UPDATE`;
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
      });
      if (!variant) continue;

      const releaseQty = Math.min(item.quantity, variant.reservedStock);
      const newReserved = variant.reservedStock - releaseQty;

      await tx.productVariant.update({
        where: { id: variant.id },
        data: { reservedStock: newReserved },
      });

      await tx.inventoryMovement.create({
        data: {
          variantId: variant.id,
          orderId: order.id,
          actorId: requesterId,
          type: InventoryMovementType.RELEASED,
          quantityChange: -releaseQty,
          previousStock: variant.stock,
          newStock: variant.stock,
          previousReserved: variant.reservedStock,
          newReserved,
          notes: `Order ${order.orderNumber} cancelled`,
        },
      });
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.CANCELLED,
        cancelledAt: new Date(),
      },
    });

    await tx.notification.create({
      data: {
        userId: order.userId,
        title: `Order ${order.orderNumber} Cancelled`,
        message: 'Your order has been cancelled and reserved stock has been released.',
        type: NotificationType.ORDER_STATUS,
        linkUrl: `/dashboard/orders/${order.id}`,
      },
    });

    if (isAdmin) {
      await recordAuditLog(
        {
          adminId: requesterId,
          action: 'CANCEL_ORDER',
          entityType: 'Order',
          entityId: order.id,
          details: { orderNumber: order.orderNumber },
          ipAddress,
        },
        tx
      );
    }

    return updated;
  });
}

export async function updateOrderStatusAdmin(
  adminId: string,
  orderId: string,
  newStatus: OrderStatus,
  ipAddress?: string
) {
  if (newStatus === OrderStatus.CANCELLED) {
    return cancelOrder(orderId, adminId, true, ipAddress);
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { payment: true, items: true },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    const fulfillmentStatuses: OrderStatus[] = [
      OrderStatus.PROCESSING,
      OrderStatus.PACKED,
      OrderStatus.SHIPPED,
      OrderStatus.COMPLETED,
    ];

    if (
      fulfillmentStatuses.includes(newStatus) &&
      (!order.paidAt || order.payment?.status !== PaymentStatus.PAID)
    ) {
      throw new BadRequestError(
        'Unpaid orders cannot move into processing or fulfillment. Payment confirmation is required first.'
      );
    }

    if (newStatus === OrderStatus.EXPIRED && order.status === OrderStatus.PENDING_PAYMENT) {
      for (const item of order.items) {
        await tx.$queryRaw`SELECT id FROM ProductVariant WHERE id = ${item.variantId} FOR UPDATE`;
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
        });
        if (!variant) continue;

        const releaseQty = Math.min(item.quantity, variant.reservedStock);
        const newReserved = variant.reservedStock - releaseQty;

        await tx.productVariant.update({
          where: { id: variant.id },
          data: { reservedStock: newReserved },
        });

        await tx.inventoryMovement.create({
          data: {
            variantId: variant.id,
            orderId: order.id,
            actorId: adminId,
            type: InventoryMovementType.RELEASED,
            quantityChange: -releaseQty,
            previousStock: variant.stock,
            newStock: variant.stock,
            previousReserved: variant.reservedStock,
            newReserved,
            notes: `Order ${order.orderNumber} marked expired by admin`,
          },
        });
      }
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: newStatus,
        ...(newStatus === OrderStatus.EXPIRED ? { expiredAt: new Date() } : {}),
        ...(newStatus === OrderStatus.COMPLETED ? { completedAt: new Date() } : {}),
      },
    });

    await tx.notification.create({
      data: {
        userId: order.userId,
        title: `Order ${order.orderNumber} Updated`,
        message: `Your order status is now ${newStatus.replace('_', ' ')}.`,
        type: NotificationType.ORDER_STATUS,
        linkUrl: `/dashboard/orders/${order.id}`,
      },
    });

    await recordAuditLog(
      {
        adminId,
        action: 'UPDATE_ORDER_STATUS',
        entityType: 'Order',
        entityId: order.id,
        details: { previousStatus: order.status, newStatus },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}
