import { ADMIN_SEED_OUTCOME, seedAdmin } from '../../prisma/seed/admin.seed.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createTestPrisma, resetAuthTables } from '../support/test-users.js';

describe('Admin seed (e2e)', () => {
  let prisma: PrismaClient;
  const email = 'Seed.Admin@Example.test';
  const normalizedEmail = 'seed.admin@example.test';

  beforeAll(async () => {
    prisma = createTestPrisma();
  });

  beforeEach(async () => {
    await resetAuthTables(prisma);
  });

  afterAll(async () => {
    await resetAuthTables(prisma);
    await prisma.$disconnect();
  });

  it('creates the admin with a normalized email', async () => {
    const actual = await seedAdmin({ prisma, email, password: 'first-password-123', isReset: false });

    expect(actual.outcome).toBe(ADMIN_SEED_OUTCOME.CREATED);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: normalizedEmail } });
    expect(user.role).toBe('ADMIN');
  });

  it('leaves an existing user untouched without --reset, even a deactivated one', async () => {
    await seedAdmin({ prisma, email, password: 'first-password-123', isReset: false });
    const before = await prisma.user.update({ where: { email: normalizedEmail }, data: { isActive: false } });

    const actual = await seedAdmin({ prisma, email, password: 'second-password-123', isReset: false });

    const after = await prisma.user.findUniqueOrThrow({ where: { email: normalizedEmail } });
    expect(actual.outcome).toBe(ADMIN_SEED_OUTCOME.UNCHANGED);
    expect(after.isActive).toBe(false);
    expect(after.passwordHash).toBe(before.passwordHash);
  });

  it('with --reset changes the password, reactivates the user and revokes all sessions', async () => {
    const created = await seedAdmin({ prisma, email, password: 'first-password-123', isReset: false });
    const before = await prisma.user.update({ where: { id: created.userId }, data: { isActive: false } });
    await prisma.authSession.create({
      data: { jti: 'seed-session', userId: created.userId, expiresAt: new Date(Date.now() + 3_600_000) },
    });

    const actual = await seedAdmin({ prisma, email, password: 'second-password-123', isReset: true });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: created.userId } });
    const session = await prisma.authSession.findUniqueOrThrow({ where: { jti: 'seed-session' } });
    expect(actual.outcome).toBe(ADMIN_SEED_OUTCOME.RESET);
    expect(after.isActive).toBe(true);
    expect(after.passwordHash).not.toBe(before.passwordHash);
    expect(session.revokedAt).not.toBeNull();
  });
});
