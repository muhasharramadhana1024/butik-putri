import { DiscountType, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

export async function validateVoucherForUser(
  code: string,
  userId: string,
  subtotal: number,
  tx?: Prisma.TransactionClient
) {
  const client = tx ?? prisma;
  const normalizedCode = code.trim().toUpperCase();

  const voucher = await client.voucher.findUnique({
    where: { code: normalizedCode },
  });

  if (!voucher || !voucher.isActive) {
    throw new BadRequestError('Voucher code is invalid or inactive');
  }

  const now = new Date();
  if (now < voucher.startDate || now > voucher.endDate) {
    throw new BadRequestError('Voucher is not within its valid period');
  }

  const minPurchase = Number(voucher.minPurchase);
  if (subtotal < minPurchase) {
    throw new BadRequestError(
      `Minimum purchase of Rp ${minPurchase.toLocaleString('id-ID')} is required for this voucher`
    );
  }

  if (voucher.usageLimit != null && voucher.usedCount >= voucher.usageLimit) {
    throw new BadRequestError('Voucher usage limit has been reached');
  }

  if (voucher.perCustomerLimit != null) {
    const customerUses = await client.voucherUsage.count({
      where: { voucherId: voucher.id, userId },
    });
    if (customerUses >= voucher.perCustomerLimit) {
      throw new BadRequestError('You have reached the usage limit for this voucher');
    }
  }

  let discountAmount = 0;
  if (voucher.discountType === DiscountType.PERCENTAGE) {
    discountAmount = (subtotal * Number(voucher.discountValue)) / 100;
    if (voucher.maxDiscount != null) {
      discountAmount = Math.min(discountAmount, Number(voucher.maxDiscount));
    }
  } else {
    discountAmount = Number(voucher.discountValue);
  }

  discountAmount = Math.min(Math.round(discountAmount), subtotal);

  return {
    voucher,
    discountAmount,
  };
}

export async function listPublicVouchers() {
  const now = new Date();
  return prisma.voucher.findMany({
    where: {
      isActive: true,
      startDate: { lte: now },
      endDate: { gte: now },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      code: true,
      description: true,
      discountType: true,
      discountValue: true,
      minPurchase: true,
      maxDiscount: true,
      startDate: true,
      endDate: true,
    },
  });
}

export async function listAllVouchersAdmin() {
  return prisma.voucher.findMany({
    orderBy: { createdAt: 'desc' },
  });
}

export async function createVoucher(
  adminId: string,
  input: {
    code: string;
    description?: string;
    discountType: 'PERCENTAGE' | 'FIXED';
    discountValue: number;
    minPurchase: number;
    maxDiscount?: number | null;
    startDate: Date;
    endDate: Date;
    usageLimit?: number | null;
    perCustomerLimit?: number | null;
    isActive: boolean;
  },
  ipAddress?: string
) {
  const voucher = await prisma.voucher.create({
    data: {
      ...input,
      code: input.code.toUpperCase(),
    },
  });

  await recordAuditLog({
    adminId,
    action: 'CREATE_VOUCHER',
    entityType: 'Voucher',
    entityId: voucher.id,
    details: { code: voucher.code },
    ipAddress,
  });

  return voucher;
}

export async function updateVoucher(
  adminId: string,
  voucherId: string,
  input: Record<string, unknown>,
  ipAddress?: string
) {
  const existing = await prisma.voucher.findUnique({ where: { id: voucherId } });
  if (!existing) {
    throw new NotFoundError('Voucher not found');
  }

  const updated = await prisma.voucher.update({
    where: { id: voucherId },
    data: input,
  });

  await recordAuditLog({
    adminId,
    action: 'UPDATE_VOUCHER',
    entityType: 'Voucher',
    entityId: voucherId,
    details: input,
    ipAddress,
  });

  return updated;
}
