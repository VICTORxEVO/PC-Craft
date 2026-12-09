import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { User } from '@prisma/client';
import type {
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '@ibuildit/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { signAccessToken } from '../../middlewares/auth.middleware.js';
import { AppError } from '../../middlewares/error.middleware.js';

export interface SessionClientMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: User['role'];
  phone: string | null;
  city: string | null;
  streetAddress: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function sanitizeUser(user: User): PublicUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    city: user.city,
    streetAddress: user.streetAddress,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function parseDurationToMs(raw: string, fallbackMs: number): number {
  const match = /^(\d+)\s*(s|m|h|d)$/i.exec(raw.trim());
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2]!.toLowerCase();
  switch (unit) {
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return fallbackMs;
  }
}

async function issueSessionTokens(user: User, meta: SessionClientMeta) {
  const accessMaxAgeMs = parseDurationToMs(
    env.JWT_ACCESS_EXPIRES_IN,
    15 * 60 * 1000
  );
  const refreshMaxAgeMs = parseDurationToMs(
    env.JWT_REFRESH_EXPIRES_IN,
    7 * 24 * 60 * 60 * 1000
  );

  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  const rawRefreshToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + refreshMaxAgeMs);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
      expiresAt,
    },
  });

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken: rawRefreshToken,
    accessMaxAgeMs,
    refreshMaxAgeMs,
  };
}

export const authService = {
  async register(input: RegisterInput, meta: SessionClientMeta) {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      throw new AppError(
        409,
        'An account with this email already exists',
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        phone: input.phone ?? null,
        role: 'CUSTOMER',
      },
    });

    return issueSessionTokens(user, meta);
  },

  async login(input: LoginInput, meta: SessionClientMeta) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (!user) {
      throw new AppError(
        401,
        'Invalid email or password',
        'INVALID_CREDENTIALS'
      );
    }

    const validPassword = await bcrypt.compare(
      input.password,
      user.passwordHash
    );
    if (!validPassword) {
      throw new AppError(
        401,
        'Invalid email or password',
        'INVALID_CREDENTIALS'
      );
    }

    return issueSessionTokens(user, meta);
  },

  async refresh(rawRefreshToken: string, meta: SessionClientMeta) {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const existingToken = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !existingToken ||
      existingToken.revokedAt !== null ||
      existingToken.expiresAt <= new Date()
    ) {
      throw new AppError(
        401,
        'Invalid or expired refresh session',
        'INVALID_REFRESH_TOKEN'
      );
    }

    const accessMaxAgeMs = parseDurationToMs(
      env.JWT_ACCESS_EXPIRES_IN,
      15 * 60 * 1000
    );
    const refreshMaxAgeMs = parseDurationToMs(
      env.JWT_REFRESH_EXPIRES_IN,
      7 * 24 * 60 * 60 * 1000
    );

    const newRawRefreshToken = crypto.randomBytes(48).toString('hex');
    const newTokenHash = hashRefreshToken(newRawRefreshToken);
    const newExpiresAt = new Date(Date.now() + refreshMaxAgeMs);

    await prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: {
          id: existingToken.id,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      if (revoked.count === 0) {
        throw new AppError(
          401,
          'Refresh token has already been rotated',
          'INVALID_REFRESH_TOKEN'
        );
      }

      await tx.refreshToken.create({
        data: {
          userId: existingToken.userId,
          tokenHash: newTokenHash,
          userAgent: meta.userAgent?.slice(0, 255) ?? existingToken.userAgent,
          ipAddress: meta.ipAddress?.slice(0, 64) ?? existingToken.ipAddress,
          expiresAt: newExpiresAt,
        },
      });
    });

    const accessToken = signAccessToken({
      sub: existingToken.user.id,
      email: existingToken.user.email,
      role: existingToken.user.role,
    });

    return {
      user: sanitizeUser(existingToken.user),
      accessToken,
      refreshToken: newRawRefreshToken,
      accessMaxAgeMs,
      refreshMaxAgeMs,
    };
  },

  async logout(userId?: string, rawRefreshToken?: string) {
    if (!rawRefreshToken) return;
    const tokenHash = hashRefreshToken(rawRefreshToken);
    await prisma.refreshToken.updateMany({
      where: {
        ...(userId ? { userId } : {}),
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  },

  async logoutAll(userId: string) {
    const result = await prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
    return { revokedSessions: result.count };
  },

  async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new AppError(404, 'User account not found', 'USER_NOT_FOUND');
    }

    const activeSessionsCount = await prisma.refreshToken.count({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    return {
      user: sanitizeUser(user),
      activeSessionsCount,
    };
  },

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.streetAddress !== undefined
          ? { streetAddress: input.streetAddress }
          : {}),
      },
    });

    return { user: sanitizeUser(user) };
  },
};
