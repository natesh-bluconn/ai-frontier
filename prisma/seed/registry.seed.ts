import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { normalizeUrl } from '../../src/common/url/normalize-url.js';
import { slugify } from '../../src/common/text/slugify.js';
import { toInputJson } from '../../src/common/prisma/prisma-errors.js';
import { sourceDefinitionSchema } from '../../src/modules/news-sources/news-sources.schemas.js';
import { SEED_COMPANIES, SEED_SOURCES, type SeedCompany, type SeedSource } from './registry.data.js';

export interface RegistrySeedResult {
  companies: number;
  sources: number;
}

/** Fails fast on invalid seed data: every source goes through the same validation as the admin API. */
export function validateRegistrySeedData(params: {
  companies: readonly SeedCompany[];
  sources: readonly SeedSource[];
}): string[] {
  const problems: string[] = [];
  const companyNames = new Set(params.companies.map((company) => company.name));
  const slugs = new Set<string>();
  for (const company of params.companies) {
    const slug = slugify(company.name);
    if (slugs.has(slug)) {
      problems.push(`duplicate company slug: ${slug}`);
    }
    slugs.add(slug);
  }
  const urls = new Set<string>();
  for (const source of params.sources) {
    if (source.companyName !== null && !companyNames.has(source.companyName)) {
      problems.push(`${source.name}: unknown company ${source.companyName}`);
    }
    const parsed = sourceDefinitionSchema.safeParse(source);
    if (!parsed.success) {
      problems.push(`${source.name}: ${parsed.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join('; ')}`);
      continue;
    }
    const normalized = normalizeUrl(source.sourceUrl);
    if (urls.has(normalized)) {
      problems.push(`duplicate source url: ${normalized}`);
    }
    urls.add(normalized);
  }
  return problems;
}

/**
 * Idempotent and CREATE-ONLY: companies are matched by slug and sources by normalized `source_url`;
 * rows that already exist are never modified. Re-running therefore cannot undo an admin's edits
 * (names, selectors, polling, reliability, company links, `isActive`). To change seeded data, use the admin API.
 * Sources are linked to companies by slug, so a company an admin renamed is still found.
 */
export async function seedRegistry(params: {
  prisma: PrismaClient;
  companies?: readonly SeedCompany[];
  sources?: readonly SeedSource[];
}): Promise<RegistrySeedResult> {
  const { prisma, companies = SEED_COMPANIES, sources = SEED_SOURCES } = params;
  const problems = validateRegistrySeedData({ companies, sources });
  if (problems.length > 0) {
    throw new Error(`Invalid registry seed data:\n${problems.join('\n')}`);
  }

  await prisma.$transaction(
    companies.map((company) =>
      prisma.company.upsert({
        where: { slug: slugify(company.name) },
        create: { ...company, slug: slugify(company.name) },
        update: {},
      }),
    ),
  );

  const companyRows = await prisma.company.findMany({ select: { id: true, slug: true } });
  const companyIdBySlug = new Map(companyRows.map((row) => [row.slug, row.id]));

  await prisma.$transaction(
    sources.map((source) => {
      const sourceUrl = normalizeUrl(source.sourceUrl);
      const companyId = source.companyName === null ? null : (companyIdBySlug.get(slugify(source.companyName)) ?? null);
      return prisma.newsSource.upsert({
        where: { sourceUrl },
        create: {
          name: source.name,
          sourceUrl,
          feedUrl: source.feedUrl,
          sourceType: source.sourceType,
          pollingIntervalMinutes: source.pollingIntervalMinutes,
          reliabilityLevel: source.reliabilityLevel,
          isActive: source.isActive,
          companyId,
          config: toInputJson(source.config),
        },
        update: {},
      });
    }),
  );

  return { companies: companies.length, sources: sources.length };
}
