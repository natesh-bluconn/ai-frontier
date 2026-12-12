import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { seedRegistry } from './registry.seed.js';

async function run(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const result = await seedRegistry({ prisma });
    process.stdout.write(`Registry seeded: ${result.companies} companies, ${result.sources} sources\n`);
  } finally {
    await prisma.$disconnect();
  }
}

await run();
