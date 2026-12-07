import crypto from 'crypto';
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
  AppError,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors.js';

export function isMidtransConfigured(): boolean {
  return Boolean(env.MIDTRANS_SERVER_KEY && env.MIDTRANS_CLIENT_KEY);
}

export function getMidtransConfig() {
  return {
    enabled: isMidtransConfigured(),
    provider: 'midtrans',
    clientKey: env.MIDTRANS_CLIENT_KEY || null,
    isProduction: env.MIDTRANS_IS_PRODUCTION,
  };
}

function getSnapApiBaseUrl(): string {
  return env.MIDTRANS_IS_PRODUCTION
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
}

export function computeMidtransSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  serverKey: string
): string {
  return crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');
}

export async function createMidtransSnapTransaction(orderId: string, userId: string) {
  if (!isMidtransConfigured()) {
    throw new AppError(
      'Midtrans payment gateway is not configured. Please set MIDTRANS_SERVER_KEY and MIDTRANS_CLIENT_KEY in backend/.env.',
      503,
      'PAYMENT_NOT_CONFIGURED'
    );
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: {
        select: {
          email: true,
          profile: { select: { fullName: true, phone: true } },
        },
      },
      items: true,
      payment: true,
    },
  });

  if (!order) {
    throw new NotFoundError('Order not found');
  }

  if (order.userId !== userId) {
    throw new ForbiddenError('You do not have access to this order');
  }

  if (order.status !== OrderStatus.PENDING_PAYMENT || order.paidAt) {
    throw new BadRequestError('Only pending-payment orders can initiate payment');
  }

  if (order.reservationExpiresAt < new Date()) {
    throw new BadRequestError('Order reservation has expired');
  }

  // Reuse existing Snap token if already generated for this pending order
  const existingMeta = order.payment?.metadataJson as
    | { snapToken?: string; redirectUrl?: string }
    | null
    | undefined;
  if (existingMeta?.snapToken && existingMeta?.redirectUrl) {
    return {
      snapToken: existingMeta.snapToken,
      redirectUrl: existingMeta.redirectUrl,
      clientKey: env.MIDTRANS_CLIENT_KEY,
      isProduction: env.MIDTRANS_IS_PRODUCTION,
      orderNumber: order.orderNumber,
      totalAmount: Number(order.totalAmount),
    };
  }

  const grossAmount = Math.round(Number(order.totalAmount));
  if (grossAmount <= 0) {
    throw new BadRequestError('Order total must be greater than zero');
  }

  const itemDetails = order.items.map((item) => ({
    id: item.skuSnapshot.slice(0, 50),
    price: Math.round(Number(item.unitPriceSnapshot)),
    quantity: item.quantity,
    name: `${item.productNameSnapshot} (${item.variantSizeSnapshot})`.slice(0, 50),
  }));

  if (Number(order.discountAmount) > 0) {
    itemDetails.push({
      id: 'VOUCHER-DISCOUNT',
      price: -Math.round(Number(order.discountAmount)),
      quantity: 1,
      name: 'Boutique Voucher Discount',
    });
  }

  if (Number(order.shippingCost) > 0) {
    itemDetails.push({
      id: 'SHIPPING-FEE',
      price: Math.round(Number(order.shippingCost)),
      quantity: 1,
      name: 'Shipping Cost',
    });
  }

  const payload = {
    transaction_details: {
      order_id: order.orderNumber,
      gross_amount: grossAmount,
    },
    item_details: itemDetails,
    customer_details: {
      first_name: order.user.profile?.fullName || order.shippingRecipient,
      email: order.user.email,
      phone: order.shippingPhone,
      shipping_address: {
        first_name: order.shippingRecipient,
        phone: order.shippingPhone,
        address: order.shippingStreet.slice(0, 200),
        city: order.shippingCity.slice(0, 50),
        postal_code: order.shippingPostalCode.slice(0, 10),
        country_code: 'IDN',
      },
    },
    callbacks: {
      finish: `${env.FRONTEND_URL}/dashboard/orders/${order.id}`,
    },
  };

  const authHeader = Buffer.from(`${env.MIDTRANS_SERVER_KEY}:`).toString('base64');

  let response: Response;
  try {
    response = await fetch(getSnapApiBaseUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new AppError(
      'Unable to reach Midtrans payment gateway. Please try again.',
      502,
      'MIDTRANS_NETWORK_ERROR'
    );
  }

  const data = (await response.json().catch(() => ({}))) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };

  if (!response.ok || !data.token) {
    throw new AppError(
      data.error_messages?.[0] || 'Failed to create Midtrans Snap transaction',
      502,
      'MIDTRANS_CREATE_FAILED'
    );
  }

  await prisma.payment.upsert({
    where: { orderId: order.id },
    create: {
      orderId: order.id,
      provider: 'midtrans',
      status: PaymentStatus.PENDING,
      amount: order.totalAmount,
      currency: 'IDR',
      metadataJson: {
        snapToken: data.token,
        redirectUrl: data.redirect_url,
      },
    },
    update: {
      provider: 'midtrans',
      status: PaymentStatus.PENDING,
      metadataJson: {
        snapToken: data.token,
        redirectUrl: data.redirect_url,
      },
    },
  });

  return {
    snapToken: data.token,
    redirectUrl: data.redirect_url,
    clientKey: env.MIDTRANS_CLIENT_KEY,
    isProduction: env.MIDTRANS_IS_PRODUCTION,
    orderNumber: order.orderNumber,
    totalAmount: Number(order.totalAmount),
  };
}

export interface MidtransWebhookPayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  transaction_id?: string;
  payment_type?: string;
  fraud_status?: string;
}

export async function handleMidtransWebhook(notification: MidtransWebhookPayload) {
  if (!env.MIDTRANS_SERVER_KEY) {
    throw new AppError('Midtrans server key is not configured', 503, 'PAYMENT_NOT_CONFIGURED');
  }

  const expectedSignature = computeMidtransSignature(
    notification.order_id,
    notification.status_code,
    notification.gross_amount,
    env.MIDTRANS_SERVER_KEY
  );

  if (
    !notification.signature_key ||
    notification.signature_key.toLowerCase() !== expectedSignature.toLowerCase()
  ) {
    throw new UnauthorizedError('Invalid Midtrans webhook signature');
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber: notification.order_id },
  });
  if (!order) {
    throw new NotFoundError('Order not found for Midtrans notification');
  }

  const txStatus = notification.transaction_status;
  const fraudStatus = notification.fraud_status;
  const isPaid =
    txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus === 'accept');
  const isExpired = txStatus === 'expire';
  const isFailed = txStatus === 'cancel' || txStatus === 'deny';

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${order.id} FOR UPDATE`;

    const freshOrder = await tx.order.findUnique({
      where: { id: order.id },
      include: {
        items: { orderBy: { variantId: 'asc' } },
        payment: true,
      },
    });
    if (!freshOrder) return { status: 'ignored' };

    if (isPaid) {
      // Idempotency: prevent double stock deduction on duplicate webhooks
      if (freshOrder.paidAt && freshOrder.payment?.status === PaymentStatus.PAID) {
        return { status: 'already_paid', orderNumber: freshOrder.orderNumber };
      }

      const now = new Date();
      for (const item of freshOrder.items) {
        await tx.$queryRaw`SELECT id FROM ProductVariant WHERE id = ${item.variantId} FOR UPDATE`;
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
        });
        if (!variant) continue;

        const deductReserved = Math.min(item.quantity, variant.reservedStock);
        const newStock = Math.max(0, variant.stock - item.quantity);
        const newReserved = variant.reservedStock - deductReserved;

        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            stock: newStock,
            reservedStock: newReserved,
          },
        });

        await tx.product.update({
          where: { id: item.productId },
          data: { soldCount: { increment: item.quantity } },
        });

        await tx.inventoryMovement.create({
          data: {
            variantId: variant.id,
            orderId: freshOrder.id,
            type: InventoryMovementType.SOLD,
            quantityChange: -item.quantity,
            previousStock: variant.stock,
            newStock,
            previousReserved: variant.reservedStock,
            newReserved,
            notes: `Sold via Midtrans (${notification.payment_type || 'snap'}) for order ${freshOrder.orderNumber}`,
          },
        });
      }

      await tx.payment.upsert({
        where: { orderId: freshOrder.id },
        create: {
          orderId: freshOrder.id,
          provider: 'midtrans',
          externalTransactionId: notification.transaction_id ?? null,
          status: PaymentStatus.PAID,
          amount: freshOrder.totalAmount,
          currency: 'IDR',
          paidAt: now,
          metadataJson: notification as unknown as Prisma.InputJsonValue,
        },
        update: {
          provider: 'midtrans',
          externalTransactionId: notification.transaction_id ?? null,
          status: PaymentStatus.PAID,
          paidAt: now,
          metadataJson: notification as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.order.update({
        where: { id: freshOrder.id },
        data: {
          status: OrderStatus.PROCESSING,
          paidAt: now,
        },
      });

      await tx.notification.create({
        data: {
          userId: freshOrder.userId,
          title: `Payment Confirmed for ${freshOrder.orderNumber}`,
          message:
            'Thank you! Your Midtrans payment has been confirmed and your order is now being processed.',
          type: NotificationType.ORDER_STATUS,
          linkUrl: `/dashboard/orders/${freshOrder.id}`,
        },
      });

      return { status: 'paid', orderNumber: freshOrder.orderNumber };
    }

    if ((isExpired || isFailed) && freshOrder.status === OrderStatus.PENDING_PAYMENT) {
      for (const item of freshOrder.items) {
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
            orderId: freshOrder.id,
            type: InventoryMovementType.RELEASED,
            quantityChange: -releaseQty,
            previousStock: variant.stock,
            newStock: variant.stock,
            previousReserved: variant.reservedStock,
            newReserved,
            notes: `Midtrans status ${txStatus} for order ${freshOrder.orderNumber}`,
          },
        });
      }

      await tx.payment.updateMany({
        where: { orderId: freshOrder.id },
        data: {
          externalTransactionId: notification.transaction_id ?? null,
          status: isExpired ? PaymentStatus.EXPIRED : PaymentStatus.FAILED,
          metadataJson: notification as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.order.update({
        where: { id: freshOrder.id },
        data: {
          status: isExpired ? OrderStatus.EXPIRED : OrderStatus.CANCELLED,
          ...(isExpired ? { expiredAt: new Date() } : { cancelledAt: new Date() }),
        },
      });

      await tx.notification.create({
        data: {
          userId: freshOrder.userId,
          title: `Order ${freshOrder.orderNumber} ${isExpired ? 'Expired' : 'Cancelled'}`,
          message: `Payment status: ${txStatus}. Reserved stock has been released.`,
          type: NotificationType.ORDER_STATUS,
          linkUrl: `/dashboard/orders/${freshOrder.id}`,
        },
      });

      return { status: txStatus, orderNumber: freshOrder.orderNumber };
    }

    // Pending or other non-final status
    await tx.payment.updateMany({
      where: { orderId: freshOrder.id },
      data: {
        provider: 'midtrans',
        externalTransactionId: notification.transaction_id ?? null,
        status: PaymentStatus.PENDING,
        metadataJson: notification as unknown as Prisma.InputJsonValue,
      },
    });

    return { status: txStatus, orderNumber: freshOrder.orderNumber };
  });
}
