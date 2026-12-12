import { PasswordHasher } from '@nestjs/authentication';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { normalizeEmail } from '../../src/common/auth/email.js';

export const MIN_ADMIN_PASSWORD_LENGTH = 12;

export const ADMIN_SEED_OUTCOME = {
  CREATED: 'CREATED',
  UNCHANGED: 'UNCHANGED',
  RESET: 'RESET',
} as const;
export type AdminSeedOutcome = (typeof ADMIN_SEED_OUTCOME)[keyof typeof ADMIN_SEED_OUTCOME];

export interface AdminSeedParams {
  prisma: PrismaClient;
  email: string;
  password: string;
  /** Without it an existing user is left untouched (not even reactivated). */
  isReset: boolean;
}

/**
 * Creates the ADMIN user. Create-only by default: an existing user is never modified.
 * With `isReset`, sets the password, role ADMIN and `isActive`, and revokes all the user's sessions.
 */
export async function seedAdmin(params: AdminSeedParams): Promise<{ outcome: AdminSeedOutcome; userId: string }> {
  const { prisma, password, isReset } = params;
  const email = normalizeEmail(params.email);
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing && !isReset) {
    return { outcome: ADMIN_SEED_OUTCOME.UNCHANGED, userId: existing.id };
  }

  const passwordHash = await new PasswordHasher().hash(password);
  if (!existing) {
    const created = await prisma.user.create({ data: { email, passwordHash, role: 'ADMIN', isActive: true } });
    return { outcome: ADMIN_SEED_OUTCOME.CREATED, userId: created.id };
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({ where: { id: existing.id }, data: { passwordHash, role: 'ADMIN', isActive: true } }),
    prisma.authSession.updateMany({ where: { userId: existing.id, revokedAt: null }, data: { revokedAt: now } }),
  ]);
  return { outcome: ADMIN_SEED_OUTCOME.RESET, userId: existing.id };
}
