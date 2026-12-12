import { SEED_COMPANIES, SEED_SOURCES } from './registry.data.js';
import { validateRegistrySeedData } from './registry.seed.js';

describe('registry seed data', () => {
  it('is valid: every source passes the same validation as the admin API', () => {
    expect(validateRegistrySeedData({ companies: SEED_COMPANIES, sources: SEED_SOURCES })).toEqual([]);
  });

  it('has exactly the expected counts', () => {
    const countByType = (type: string): number => SEED_SOURCES.filter((source) => source.sourceType === type).length;

    expect(SEED_COMPANIES).toHaveLength(36);
    expect(SEED_SOURCES).toHaveLength(46);
    expect(SEED_SOURCES.filter((source) => source.isActive)).toHaveLength(8);
    expect({
      RSS: countByType('RSS'),
      RESEARCH: countByType('RESEARCH'),
      API: countByType('API'),
      WEBSITE: countByType('WEBSITE'),
      AGGREGATOR: countByType('AGGREGATOR'),
      SOCIAL: countByType('SOCIAL'),
    }).toEqual({ RSS: 5, RESEARCH: 3, API: 2, WEBSITE: 33, AGGREGATOR: 3, SOCIAL: 0 });
  });

  it('activates only RSS and RESEARCH sources, and every one of them has a feed', () => {
    const active = SEED_SOURCES.filter((source) => source.isActive);

    expect(active.every((source) => source.sourceType === 'RSS' || source.sourceType === 'RESEARCH')).toBe(true);
    expect(active.every((source) => source.feedUrl !== null)).toBe(true);
  });

  it('keeps every WEBSITE, AGGREGATOR and API source inactive', () => {
    const unverifiedTypes = SEED_SOURCES.filter((source) => ['WEBSITE', 'AGGREGATOR', 'API'].includes(source.sourceType));

    expect(unverifiedTypes).toHaveLength(38);
    expect(unverifiedTypes.every((source) => !source.isActive)).toBe(true);
  });

  it('links every source company to a seeded company', () => {
    const names = new Set(SEED_COMPANIES.map((company) => company.name));

    expect(SEED_SOURCES.every((source) => source.companyName === null || names.has(source.companyName))).toBe(true);
  });

  it('never activates a source without a verified feed or selector', () => {
    const activeWithoutFeed = SEED_SOURCES.filter((source) => source.isActive && source.feedUrl === null);

    expect(activeWithoutFeed).toEqual([]);
  });

  it('leaves unverified WEBSITE drafts inactive with a note', () => {
    const drafts = SEED_SOURCES.filter((source) => source.sourceType === 'WEBSITE');

    expect(drafts.length).toBeGreaterThan(0);
    for (const draft of drafts) {
      expect(draft.isActive).toBe(false);
      expect(draft.feedUrl).toBeNull();
      expect(draft.config.note).toEqual(expect.any(String));
    }
  });

  it('reports invalid data', () => {
    const problems = validateRegistrySeedData({
      companies: SEED_COMPANIES,
      sources: [{ ...SEED_SOURCES[0], reliabilityLevel: 9, companyName: 'Nobody' }],
    });

    expect(problems.length).toBeGreaterThan(0);
  });
});
