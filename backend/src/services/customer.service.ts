import bcrypt from 'bcryptjs';
import { prisma } from '../config/database.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export async function updateProfile(
  userId: string,
  input: { fullName?: string; phone?: string | null; avatarUrl?: string | null; avatarPublicId?: string | null }
) {
  const profile = await prisma.userProfile.upsert({
    where: { userId },
    create: {
      userId,
      fullName: input.fullName ?? 'Customer',
      phone: input.phone ?? null,
      avatarUrl: input.avatarUrl ?? null,
      avatarPublicId: input.avatarPublicId ?? null,
    },
    update: input,
  });
  return profile;
}

export async function changePassword(
  userId: string,
  currentPassword: string | undefined,
  newPassword: string
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new NotFoundError('User not found');
  }

  if (user.passwordHash) {
    if (!currentPassword) {
      throw new BadRequestError('Current password is required');
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestError('Current password is incorrect');
    }
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });
}

export async function listAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId, deletedAt: null },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createAddress(
  userId: string,
  input: {
    label: string;
    recipientName: string;
    phone: string;
    province: string;
    city: string;
    district: string;
    village: string;
    postalCode: string;
    streetAddress: string;
    deliveryInstructions?: string;
    isDefault?: boolean;
  }
) {
  return prisma.$transaction(async (tx) => {
    const existingCount = await tx.address.count({
      where: { userId, deletedAt: null },
    });
    const shouldBeDefault = input.isDefault || existingCount === 0;

    if (shouldBeDefault) {
      await tx.address.updateMany({
        where: { userId, deletedAt: null },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        ...input,
        userId,
        isDefault: shouldBeDefault,
      },
    });
  });
}

export async function updateAddress(
  userId: string,
  addressId: string,
  input: Partial<{
    label: string;
    recipientName: string;
    phone: string;
    province: string;
    city: string;
    district: string;
    village: string;
    postalCode: string;
    streetAddress: string;
    deliveryInstructions: string;
    isDefault: boolean;
  }>
) {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId, deletedAt: null },
  });
  if (!existing) {
    throw new NotFoundError('Address not found');
  }

  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.address.updateMany({
        where: { userId, deletedAt: null },
        data: { isDefault: false },
      });
    }

    return tx.address.update({
      where: { id: addressId },
      data: input,
    });
  });
}

export async function deleteAddress(userId: string, addressId: string) {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId, deletedAt: null },
  });
  if (!existing) {
    throw new NotFoundError('Address not found');
  }

  await prisma.address.update({
    where: { id: addressId },
    data: { deletedAt: new Date(), isDefault: false },
  });
}
