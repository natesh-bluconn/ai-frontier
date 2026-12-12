import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import type { Role } from '../../src/common/domain/index.js';

export const TEST_PASSWORD = 'correct-horse-battery-staple';

export function createTestPrisma(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
}

export async function resetAuthTables(prisma: PrismaClient): Promise<void> {
  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
}

export async function createTestUser(params: {
  prisma: PrismaClient;
  email: string;
  role: Role;
  isActive?: boolean;
}): Promise<void> {
  const passwordHash = await new PasswordHasher().hash(TEST_PASSWORD);
  await params.prisma.user.create({
    data: { email: params.email, passwordHash, role: params.role, isActive: params.isActive ?? true },
  });
}

/** Removes registry rows. Sources first: they reference companies. */
export async function resetRegistryTables(prisma: PrismaClient): Promise<void> {
  await prisma.newsSource.deleteMany();
  await prisma.company.deleteMany();
}
