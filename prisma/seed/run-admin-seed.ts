import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { ADMIN_SEED_OUTCOME, MIN_ADMIN_PASSWORD_LENGTH, seedAdmin } from './admin.seed.js';

const RESET_FLAG = '--reset';

const seedEnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  ADMIN_EMAIL: z.email(),
  ADMIN_PASSWORD: z.string().min(MIN_ADMIN_PASSWORD_LENGTH),
});

async function run(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Cannot seed admin: set valid ${fields} (ADMIN_PASSWORD needs ${MIN_ADMIN_PASSWORD_LENGTH}+ chars)`);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: parsed.data.DATABASE_URL }) });
  try {
    const result = await seedAdmin({
      prisma,
      email: parsed.data.ADMIN_EMAIL,
      password: parsed.data.ADMIN_PASSWORD,
      isReset: process.argv.includes(RESET_FLAG),
    });
    const message =
      result.outcome === ADMIN_SEED_OUTCOME.UNCHANGED
        ? `Admin ${parsed.data.ADMIN_EMAIL} already exists: left unchanged. Use "npm run db:seed:admin:reset" to reset the password.`
        : `Admin ${parsed.data.ADMIN_EMAIL}: ${result.outcome.toLowerCase()} (${result.userId})`;
    process.stdout.write(`${message}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

await run();
