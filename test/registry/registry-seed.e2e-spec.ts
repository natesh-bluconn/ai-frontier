import { SEED_COMPANIES, SEED_SOURCES } from '../../prisma/seed/registry.data.js';
import { seedRegistry } from '../../prisma/seed/registry.seed.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createTestPrisma, resetRegistryTables } from '../support/test-users.js';

describe('Registry seed (e2e)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await resetRegistryTables(prisma);
  });

  afterAll(async () => {
    await resetRegistryTables(prisma);
    await prisma.$disconnect();
  });

  it('is idempotent: a second run leaves the same counts', async () => {
    const first = await seedRegistry({ prisma });
    const afterFirst = { companies: await prisma.company.count(), sources: await prisma.newsSource.count() };

    const second = await seedRegistry({ prisma });
    const afterSecond = { companies: await prisma.company.count(), sources: await prisma.newsSource.count() };

    expect(first).toEqual({ companies: SEED_COMPANIES.length, sources: SEED_SOURCES.length });
    expect(second).toEqual(first);
    expect(afterFirst).toEqual({ companies: SEED_COMPANIES.length, sources: SEED_SOURCES.length });
    expect(afterSecond).toEqual(afterFirst);
  });

  it('links sources to their company and keeps an admin-activated source active on re-run', async () => {
    const source = await prisma.newsSource.findUniqueOrThrow({ where: { sourceUrl: 'https://openai.com/news' }, include: { company: true } });
    expect(source.company?.slug).toBe('openai');
    expect(source.isActive).toBe(false);

    await prisma.newsSource.update({ where: { id: source.id }, data: { isActive: true } });
    await seedRegistry({ prisma });

    const after = await prisma.newsSource.findUniqueOrThrow({ where: { id: source.id } });
    expect(after.isActive).toBe(true);
    await prisma.newsSource.update({ where: { id: source.id }, data: { isActive: false } });
  });

  it('is create-only: admin edits to seeded companies and sources survive a re-seed', async () => {
    const source = await prisma.newsSource.findUniqueOrThrow({ where: { sourceUrl: 'https://openai.com/news' } });
    const company = await prisma.company.findUniqueOrThrow({ where: { slug: 'openai' } });
    const otherCompany = await prisma.company.findUniqueOrThrow({ where: { slug: 'anthropic' } });
    await prisma.company.update({
      where: { id: company.id },
      data: { name: 'OpenAI Group', website: 'https://example.org', isActive: false },
    });
    await prisma.newsSource.update({
      where: { id: source.id },
      data: {
        name: 'Renamed Source',
        isActive: true,
        pollingIntervalMinutes: 15,
        reliabilityLevel: 2,
        feedUrl: 'https://openai.com/verified-feed.xml',
        companyId: otherCompany.id,
        config: { listSelector: 'a.post', requiresJs: true },
      },
    });

    await seedRegistry({ prisma });

    const companyAfter = await prisma.company.findUniqueOrThrow({ where: { id: company.id } });
    const sourceAfter = await prisma.newsSource.findUniqueOrThrow({ where: { id: source.id } });
    expect(companyAfter).toMatchObject({ name: 'OpenAI Group', website: 'https://example.org', isActive: false });
    expect(sourceAfter).toMatchObject({
      name: 'Renamed Source',
      isActive: true,
      pollingIntervalMinutes: 15,
      reliabilityLevel: 2,
      feedUrl: 'https://openai.com/verified-feed.xml',
      companyId: otherCompany.id,
      config: { listSelector: 'a.post', requiresJs: true },
    });
    expect(await prisma.company.count()).toBe(SEED_COMPANIES.length);
    expect(await prisma.newsSource.count()).toBe(SEED_SOURCES.length);
  });

  it('links a re-created source to a company an admin renamed (matched by slug)', async () => {
    await prisma.newsSource.delete({ where: { sourceUrl: 'https://mistral.ai/news' } });
    await prisma.company.update({ where: { slug: 'mistral-ai' }, data: { name: 'Mistral Renamed' } });

    await seedRegistry({ prisma });

    const source = await prisma.newsSource.findUniqueOrThrow({ where: { sourceUrl: 'https://mistral.ai/news' }, include: { company: true } });
    expect(source.company?.slug).toBe('mistral-ai');
    expect(await prisma.company.count({ where: { slug: 'mistral-ai' } })).toBe(1);
  });

  it('respects the database constraints', async () => {
    await expect(
      prisma.newsSource.create({
        data: { name: 'Bad', sourceUrl: 'https://bad.example.com', sourceType: 'RSS', pollingIntervalMinutes: 60, reliabilityLevel: 9, config: {} },
      }),
    ).rejects.toThrow();
  });
});
