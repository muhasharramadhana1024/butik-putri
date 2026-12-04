import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { UserRole, UserStatus } from '@prisma/client';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../utils/errors.js';
import {
  generateRandomToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { isSmtpConfigured, sendPasswordResetEmail } from '../utils/email.js';

const googleClient = env.GOOGLE_CLIENT_ID
  ? new OAuth2Client(env.GOOGLE_CLIENT_ID)
  : null;

const BCRYPT_ROUNDS = 12;

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
}

export interface AuthSessionResult {
  user: {
    id: string;
    email: string;
    role: UserRole;
    status: UserStatus;
    fullName: string;
    phone: string | null;
    avatarUrl: string | null;
    hasPassword: boolean;
    hasGoogle: boolean;
  };
  accessToken: string;
  refreshToken: string;
}

export async function verifyGoogleIdToken(
  idToken: string
): Promise<VerifiedGoogleProfile> {
  if (!googleClient || !env.GOOGLE_CLIENT_ID) {
    throw new BadRequestError(
      'Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID)'
    );
  }

  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
  } catch {
    throw new UnauthorizedError('Invalid or expired Google ID token');
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new UnauthorizedError('Invalid Google token payload');
  }
  if (!payload.email_verified) {
    throw new UnauthorizedError('Google account email must be verified');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    fullName: payload.name?.trim() || payload.email.split('@')[0],
    avatarUrl: payload.picture ?? null,
  };
}

async function createSessionForUser(
  user: {
    id: string;
    email: string;
    role: UserRole;
    status: UserStatus;
    passwordHash: string | null;
    googleId: string | null;
  },
  profile: { fullName: string; phone: string | null; avatarUrl: string | null },
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  if (user.status === UserStatus.SUSPENDED) {
    throw new ForbiddenError('Your account is suspended. Please contact customer support.');
  }

  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
  const { token: refreshToken } = signRefreshToken(user.id);
  const tokenHash = hashToken(refreshToken);

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
      userAgent: meta?.userAgent?.slice(0, 255),
      ipAddress: meta?.ipAddress?.slice(0, 64),
    },
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      fullName: profile.fullName,
      phone: profile.phone,
      avatarUrl: profile.avatarUrl,
      hasPassword: Boolean(user.passwordHash),
      hasGoogle: Boolean(user.googleId),
    },
    accessToken,
    refreshToken,
  };
}

export async function registerCustomer(
  input: { fullName: string; email: string; password: string; phone?: string },
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new ConflictError(
      'An account with this email already exists. Please sign in instead.'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      role: UserRole.CUSTOMER,
      status: UserStatus.ACTIVE,
      profile: {
        create: {
          fullName: input.fullName,
          phone: input.phone ?? null,
        },
      },
      cart: { create: {} },
      wishlist: { create: {} },
    },
    include: { profile: true },
  });

  return createSessionForUser(
    user,
    {
      fullName: user.profile?.fullName ?? input.fullName,
      phone: user.profile?.phone ?? null,
      avatarUrl: user.profile?.avatarUrl ?? null,
    },
    meta
  );
}

export async function loginWithPassword(
  input: { email: string; password: string },
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  const user = await prisma.user.findFirst({
    where: { email: input.email, deletedAt: null },
    include: { profile: true },
  });

  if (!user || !user.passwordHash) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new UnauthorizedError('Invalid email or password');
  }

  return createSessionForUser(
    user,
    {
      fullName: user.profile?.fullName ?? user.email,
      phone: user.profile?.phone ?? null,
      avatarUrl: user.profile?.avatarUrl ?? null,
    },
    meta
  );
}

export async function loginWithGoogle(
  idToken: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  const googleProfile = await verifyGoogleIdToken(idToken);

  // 1. Primary lookup by Google's stable `sub` identifier
  let user = await prisma.user.findFirst({
    where: { googleId: googleProfile.sub, deletedAt: null },
    include: { profile: true },
  });

  // 2. Prevent automatic linking if an email/password account already exists for this email
  if (!user) {
    const existingByEmail = await prisma.user.findFirst({
      where: { email: googleProfile.email, deletedAt: null },
      include: { profile: true },
    });

    if (existingByEmail) {
      if (existingByEmail.googleId && existingByEmail.googleId !== googleProfile.sub) {
        throw new UnauthorizedError(
          'This email is already associated with a different Google account'
        );
      }

      if (existingByEmail.passwordHash && !existingByEmail.googleId) {
        throw new ConflictError(
          'An account with this email already exists using email & password. Please sign in with your password and link your Google account in Profile & Security.'
        );
      }

      // Pre-seeded passwordless account (e.g. Google-only admin seed)
      user = await prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          googleId: googleProfile.sub,
          emailVerified: true,
          profile: existingByEmail.profile
            ? {
                update: {
                  avatarUrl:
                    existingByEmail.profile.avatarUrl ?? googleProfile.avatarUrl,
                },
              }
            : {
                create: {
                  fullName: googleProfile.fullName,
                  avatarUrl: googleProfile.avatarUrl,
                },
              },
        },
        include: { profile: true },
      });
    }
  }

  // 3. First-time customer sign-in: always assign CUSTOMER role (never ADMIN)
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: googleProfile.email,
        googleId: googleProfile.sub,
        role: UserRole.CUSTOMER,
        status: UserStatus.ACTIVE,
        emailVerified: true,
        profile: {
          create: {
            fullName: googleProfile.fullName,
            avatarUrl: googleProfile.avatarUrl,
          },
        },
        cart: { create: {} },
        wishlist: { create: {} },
      },
      include: { profile: true },
    });
  } else if (user.email !== googleProfile.email) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { email: googleProfile.email },
      include: { profile: true },
    });
  }

  return createSessionForUser(
    user,
    {
      fullName: user.profile?.fullName ?? googleProfile.fullName,
      phone: user.profile?.phone ?? null,
      avatarUrl: user.profile?.avatarUrl ?? googleProfile.avatarUrl,
    },
    meta
  );
}

export async function linkGoogleAccount(userId: string, idToken: string) {
  const googleProfile = await verifyGoogleIdToken(idToken);

  const currentUser = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: { profile: true },
  });
  if (!currentUser) {
    throw new UnauthorizedError('User account not found');
  }

  if (currentUser.email.toLowerCase() !== googleProfile.email) {
    throw new BadRequestError(
      'Google account email must match your registered account email to link.'
    );
  }

  const otherUserWithSub = await prisma.user.findFirst({
    where: { googleId: googleProfile.sub, id: { not: userId } },
  });
  if (otherUserWithSub) {
    throw new ConflictError('This Google account is already linked to another user.');
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      googleId: googleProfile.sub,
      emailVerified: true,
      profile: currentUser.profile
        ? {
            update: {
              avatarUrl: currentUser.profile.avatarUrl ?? googleProfile.avatarUrl,
            },
          }
        : undefined,
    },
    include: { profile: true },
  });

  return {
    id: updated.id,
    email: updated.email,
    role: updated.role,
    status: updated.status,
    fullName: updated.profile?.fullName ?? updated.email,
    phone: updated.profile?.phone ?? null,
    avatarUrl: updated.profile?.avatarUrl ?? null,
    hasPassword: Boolean(updated.passwordHash),
    hasGoogle: Boolean(updated.googleId),
  };
}

export async function refreshSession(
  rawRefreshToken: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw new UnauthorizedError('Refresh token is missing');
  }

  try {
    verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: { include: { profile: true } },
    },
  });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date() || stored.user.deletedAt) {
    throw new UnauthorizedError('Refresh token is invalid or revoked');
  }

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const user = stored.user;
  return createSessionForUser(
    user,
    {
      fullName: user.profile?.fullName ?? user.email,
      phone: user.profile?.phone ?? null,
      avatarUrl: user.profile?.avatarUrl ?? null,
    },
    meta
  );
}

export async function logoutSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!isSmtpConfigured()) {
    throw new AppError(
      'Email delivery service is not configured. Please contact support.',
      503,
      'EMAIL_SERVICE_UNAVAILABLE'
    );
  }

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
  });

  // Never reveal whether an email address exists in the database
  if (!user) return;

  const rawToken = generateRandomToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${rawToken}`;
  await sendPasswordResetEmail(user.email, resetUrl);
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const tokenHash = hashToken(token);
  const resetRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
    throw new BadRequestError('Password reset link is invalid or has expired');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetRecord.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: resetRecord.id },
      data: { usedAt: new Date() },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: resetRecord.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      emailVerified: true,
      passwordHash: true,
      googleId: true,
      createdAt: true,
      profile: {
        select: {
          fullName: true,
          phone: true,
          avatarUrl: true,
        },
      },
    },
  });

  if (!user) {
    throw new UnauthorizedError('User not found');
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleId),
    createdAt: user.createdAt,
    fullName: user.profile?.fullName ?? user.email,
    phone: user.profile?.phone ?? null,
    avatarUrl: user.profile?.avatarUrl ?? null,
  };
}
