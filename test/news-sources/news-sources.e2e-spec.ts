import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { NewsSourcesRepository } from '../../src/modules/news-sources/news-sources.repository.js';
import { deriveSourceHealth, ROLE, SOURCE_HEALTH } from '../../src/common/domain/index.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createTestApp } from '../support/create-test-app.js';
import { createUserAndLogin } from '../support/login.js';
import { createTestPrisma, resetAuthTables, resetRegistryTables } from '../support/test-users.js';

interface SourceBody {
  id: string;
  name: string;
  sourceUrl: string;
  isActive: boolean;
  health: { status: string };
}

const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';

describe('News sources (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaClient;
  let adminToken: string;
  let editorToken: string;
  let companyId: string;

  const auth = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];

  function rssBody(overrides: object = {}): object {
    return {
      name: 'Example Blog',
      sourceUrl: 'https://example.com/blog',
      feedUrl: 'https://example.com/feed.xml',
      sourceType: 'RSS',
      reliabilityLevel: 1,
      ...overrides,
    };
  }

  async function createSource(body: object): Promise<request.Response> {
    return await request(app.getHttpServer()).post('/admin/sources').set(...auth(adminToken)).send(body);
  }

  beforeAll(async () => {
    prisma = createTestPrisma();
    await resetRegistryTables(prisma);
    await resetAuthTables(prisma);
    app = await createTestApp();
    adminToken = await createUserAndLogin({ app, prisma, email: 'admin@sources.test', role: ROLE.ADMIN });
    editorToken = await createUserAndLogin({ app, prisma, email: 'editor@sources.test', role: ROLE.EDITOR });
    const company = await prisma.company.create({ data: { name: 'Source Co', slug: 'source-co', category: 'AI_LAB' } });
    companyId = company.id;
  });

  afterAll(async () => {
    await app.close();
    await resetRegistryTables(prisma);
    await resetAuthTables(prisma);
    await prisma.$disconnect();
  });

  describe('auth', () => {
    it('returns 401 for anonymous requests', async () => {
      const server = app.getHttpServer();

      expect((await request(server).get('/admin/sources')).status).toBe(401);
      expect((await request(server).post('/admin/sources').send({})).status).toBe(401);
      expect((await request(server).get(`/admin/sources/${UNKNOWN_ID}`)).status).toBe(401);
      expect((await request(server).patch(`/admin/sources/${UNKNOWN_ID}`).send({ isActive: false })).status).toBe(401);
    });

    it('returns 403 for an EDITOR on writes and 200 on reads', async () => {
      const post = await request(app.getHttpServer()).post('/admin/sources').set(...auth(editorToken)).send(rssBody());
      const patch = await request(app.getHttpServer()).patch(`/admin/sources/${UNKNOWN_ID}`).set(...auth(editorToken)).send({ isActive: false });
      const list = await request(app.getHttpServer()).get('/admin/sources').set(...auth(editorToken));

      expect(post.status).toBe(403);
      expect(patch.status).toBe(403);
      expect(list.status).toBe(200);
    });
  });

  describe('create', () => {
    it('creates a source as ADMIN, normalizing the URL, with defaults and health', async () => {
      const actual = await createSource(rssBody({ sourceUrl: 'https://Example.com/blog/?utm_source=x#frag', companyId }));

      expect(actual.status).toBe(201);
      expect(actual.body.data).toMatchObject({
        sourceUrl: 'https://example.com/blog',
        companyId,
        pollingIntervalMinutes: 60,
        isActive: true,
        consecutiveFailures: 0,
        health: { status: 'NEVER_CHECKED' },
      });
    });

    it('answers 409 when the same URL arrives in another spelling', async () => {
      const actual = await createSource(rssBody({ name: 'Again', sourceUrl: 'https://EXAMPLE.com/blog?ref=abc' }));

      expect(actual.status).toBe(409);
      expect(actual.body).toMatchObject({ statusCode: 409, error: 'Conflict' });
    });

    it('answers 422 for an unknown companyId', async () => {
      const actual = await createSource(rssBody({ sourceUrl: 'https://example.com/other', companyId: UNKNOWN_ID }));

      expect(actual.status).toBe(422);
      expect(actual.body).toMatchObject({ statusCode: 422 });
    });

    it.each([
      ['RSS without a feed URL', rssBody({ sourceUrl: 'https://example.com/a1', feedUrl: null })],
      ['reliability level 8', rssBody({ sourceUrl: 'https://example.com/a2', reliabilityLevel: 8 })],
      ['polling interval 1', rssBody({ sourceUrl: 'https://example.com/a3', pollingIntervalMinutes: 1 })],
      ['unknown source type', rssBody({ sourceUrl: 'https://example.com/a4', sourceType: 'FTP' })],
      ['API config without provider', { name: 'A', sourceUrl: 'https://example.com/a5', sourceType: 'API', reliabilityLevel: 2, config: { query: 'x' } }],
      ['active WEBSITE without listSelector', { name: 'W', sourceUrl: 'https://example.com/a6', sourceType: 'WEBSITE', reliabilityLevel: 1, config: {} }],
      ['unknown config key', rssBody({ sourceUrl: 'https://example.com/a7', config: { surprise: true } })],
      ['non-uuid companyId', rssBody({ sourceUrl: 'https://example.com/a8', companyId: 'abc' })],
      ['javascript: sourceUrl', rssBody({ sourceUrl: 'javascript:alert(1)' })],
      ['file: sourceUrl', rssBody({ sourceUrl: 'file:///etc/passwd' })],
      ['sourceUrl with credentials', rssBody({ sourceUrl: 'https://user:pw@example.com/blog' })],
      ['localhost sourceUrl', rssBody({ sourceUrl: 'http://localhost:3000/blog' })],
      ['IP-literal sourceUrl', rssBody({ sourceUrl: 'http://169.254.169.254/latest' })],
      ['feedUrl with credentials', rssBody({ sourceUrl: 'https://example.com/b1', feedUrl: 'https://u:p@example.com/feed.xml' })],
      ['unsafe URL inside config', { name: 'U', sourceUrl: 'https://example.com/b2', sourceType: 'API', reliabilityLevel: 2, config: { provider: 'github', params: { hook: 'http://127.0.0.1/x' } } }],
      ['secret-looking config param', { name: 'S', sourceUrl: 'https://example.com/b3', sourceType: 'API', reliabilityLevel: 2, config: { provider: 'github', params: { api_key: 'abc' } } }],
    ])('answers 400 for %s', async (_name, inputBody) => {
      const actual = await createSource(inputBody);

      expect(actual.status).toBe(400);
      expect(actual.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    });

    it.each([
      ['WEBSITE', { sourceType: 'WEBSITE', config: { listSelector: 'a.post', requiresJs: false } }],
      ['API', { sourceType: 'API', config: { provider: 'arxiv', query: 'cat:cs.AI' } }],
      ['AGGREGATOR', { sourceType: 'AGGREGATOR', config: { provider: 'gdelt', query: 'ai' } }],
      ['RESEARCH', { sourceType: 'RESEARCH', config: { categories: ['cs.AI'] } }],
      ['SOCIAL', { sourceType: 'SOCIAL', config: { platform: 'youtube', accountId: 'abc' } }],
    ])('accepts a valid %s source', async (name, inputFields) => {
      const actual = await createSource({
        name: `Typed ${name}`,
        sourceUrl: `https://typed.example.com/${name.toLowerCase()}`,
        reliabilityLevel: 3,
        ...inputFields,
      });

      expect(actual.status).toBe(201);
    });
  });

  describe('concurrent creates', () => {
    it('lets exactly one of two simultaneous creates for the same URL win; the other gets 409', async () => {
      const responses = await Promise.all([
        createSource(rssBody({ sourceUrl: 'https://race.example.com/blog' })),
        createSource(rssBody({ sourceUrl: 'https://RACE.example.com/blog/' })),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    });
  });

  describe('optimistic update', () => {
    it('refuses to write when updatedAt changed since the read (STALE)', async () => {
      const created = await createSource(rssBody({ sourceUrl: 'https://example.com/stale' }));
      const id: string = created.body.data.id;
      const repository = app.get(NewsSourcesRepository);
      const readAt = new Date(created.body.data.updatedAt);
      await prisma.newsSource.update({ where: { id }, data: { name: 'Changed elsewhere' } });

      const stale = await repository.update({ id, expectedUpdatedAt: readAt, data: { isActive: false } });
      const row = await prisma.newsSource.findUniqueOrThrow({ where: { id } });
      const fresh = await repository.update({ id, expectedUpdatedAt: row.updatedAt, data: { isActive: false } });

      expect(stale).toEqual({ status: 'STALE' });
      expect(fresh.status).toBe('OK');
    });
  });

  describe('detail and update', () => {
    it('returns detail with a health summary, 404 for unknown and 400 for malformed ids', async () => {
      const created = await createSource(rssBody({ sourceUrl: 'https://example.com/detail' }));
      const id: string = created.body.data.id;

      const found = await request(app.getHttpServer()).get(`/admin/sources/${id}`).set(...auth(editorToken));
      const missing = await request(app.getHttpServer()).get(`/admin/sources/${UNKNOWN_ID}`).set(...auth(editorToken));
      const malformed = await request(app.getHttpServer()).get('/admin/sources/nope').set(...auth(editorToken));

      expect(found.body.data.health).toMatchObject({ status: 'NEVER_CHECKED', consecutiveFailures: 0 });
      expect(missing.status).toBe(404);
      expect(malformed.status).toBe(400);
    });

    it('pauses and resumes with PATCH isActive', async () => {
      const created = await createSource(rssBody({ sourceUrl: 'https://example.com/pause' }));
      const id: string = created.body.data.id;

      const paused = await request(app.getHttpServer()).patch(`/admin/sources/${id}`).set(...auth(adminToken)).send({ isActive: false });
      const resumed = await request(app.getHttpServer()).patch(`/admin/sources/${id}`).set(...auth(adminToken)).send({ isActive: true });

      expect(paused.body.data.isActive).toBe(false);
      expect(resumed.body.data.isActive).toBe(true);
    });

    it('re-validates the merged state: removing the feed of an RSS source is a 400', async () => {
      const created = await createSource(rssBody({ sourceUrl: 'https://example.com/merge' }));

      const actual = await request(app.getHttpServer())
        .patch(`/admin/sources/${created.body.data.id}`)
        .set(...auth(adminToken))
        .send({ feedUrl: null });

      expect(actual.status).toBe(400);
    });

    it('answers 409 when the new URL belongs to another source, 422 for an unknown company, 404 for an unknown source', async () => {
      const first = await createSource(rssBody({ sourceUrl: 'https://example.com/first' }));
      await createSource(rssBody({ name: 'Second', sourceUrl: 'https://example.com/second' }));
      const id: string = first.body.data.id;

      const conflict = await request(app.getHttpServer()).patch(`/admin/sources/${id}`).set(...auth(adminToken)).send({ sourceUrl: 'https://example.com/second/' });
      const unknownCompany = await request(app.getHttpServer()).patch(`/admin/sources/${id}`).set(...auth(adminToken)).send({ companyId: UNKNOWN_ID });
      const missing = await request(app.getHttpServer()).patch(`/admin/sources/${UNKNOWN_ID}`).set(...auth(adminToken)).send({ isActive: false });

      expect(conflict.status).toBe(409);
      expect(unknownCompany.status).toBe(422);
      expect(missing.status).toBe(404);
    });
  });

  describe('list', () => {
    beforeAll(async () => {
      await resetRegistryTables(prisma);
      const company = await prisma.company.create({ data: { name: 'List Co', slug: 'list-co', category: 'BIG_TECH' } });
      companyId = company.id;
      const checked = new Date('2026-12-01T00:00:00Z');
      const base = { reliabilityLevel: 1, pollingIntervalMinutes: 60, config: {} };
      await prisma.newsSource.createMany({
        data: [
          { ...base, name: 'S1 never', sourceUrl: 'https://l.example.com/1', sourceType: 'RSS', feedUrl: 'https://l.example.com/1.xml', companyId },
          { ...base, name: 'S2 healthy', sourceUrl: 'https://l.example.com/2', sourceType: 'RSS', feedUrl: 'https://l.example.com/2.xml', lastCheckedAt: checked },
          { ...base, name: 'S3 degraded', sourceUrl: 'https://l.example.com/3', sourceType: 'RSS', feedUrl: 'https://l.example.com/3.xml', lastCheckedAt: checked, consecutiveFailures: 4, companyId },
          { ...base, name: 'S4 failing', sourceUrl: 'https://l.example.com/4', sourceType: 'WEBSITE', lastCheckedAt: checked, consecutiveFailures: 10, isActive: false },
          { ...base, name: 'S5 research', sourceUrl: 'https://l.example.com/5', sourceType: 'RESEARCH', config: { categories: ['cs.AI'] } },
        ],
      });
    });

    async function names(query: string): Promise<{ names: string[]; totalCount: number }> {
      const response = await request(app.getHttpServer()).get(`/admin/sources${query}`).set(...auth(editorToken));
      expect(response.status).toBe(200);
      return { names: response.body.data.map((source: SourceBody) => source.name), totalCount: response.body.totalCount };
    }

    it('filters by type, companyId and isActive', async () => {
      expect(await names('?type=RSS')).toEqual({ names: ['S1 never', 'S2 healthy', 'S3 degraded'], totalCount: 3 });
      expect(await names(`?companyId=${companyId}`)).toEqual({ names: ['S1 never', 'S3 degraded'], totalCount: 2 });
      expect(await names('?isActive=false')).toEqual({ names: ['S4 failing'], totalCount: 1 });
    });

    it.each([
      ['NEVER_CHECKED', ['S1 never', 'S5 research']],
      ['HEALTHY', ['S2 healthy']],
      ['DEGRADED', ['S3 degraded']],
      ['FAILING', ['S4 failing']],
    ])('filters by health %s', async (inputHealth, expectedNames) => {
      const actual = await names(`?health=${inputHealth}`);

      expect(actual.names).toEqual(expectedNames);
    });

    it('includes the derived health on each item', async () => {
      const response = await request(app.getHttpServer()).get('/admin/sources').set(...auth(editorToken));

      const statuses = response.body.data.map((source: SourceBody) => source.health.status);
      expect(statuses).toEqual(['NEVER_CHECKED', 'HEALTHY', 'DEGRADED', 'FAILING', 'NEVER_CHECKED']);
    });

    it('answers 400 for an invalid filter value', async () => {
      const actual = await request(app.getHttpServer()).get('/admin/sources?health=BROKEN').set(...auth(editorToken));

      expect(actual.status).toBe(400);
    });

    it('pages through links.next keeping filters, with no gaps or duplicates', async () => {
      const seen: string[] = [];
      let nextUrl: string | null = '/admin/sources?type=RSS&page[size]=2';
      let pages = 0;

      while (nextUrl !== null) {
        const response: request.Response = await request(app.getHttpServer()).get(nextUrl).set(...auth(editorToken));
        seen.push(...response.body.data.map((source: SourceBody) => source.name));
        nextUrl = response.body.links.next;
        pages += 1;
      }

      expect(pages).toBe(2);
      expect(seen).toEqual(['S1 never', 'S2 healthy', 'S3 degraded']);
    });

  describe('list edge cases', () => {
    beforeAll(async () => {
      await resetRegistryTables(prisma);
      const base = { reliabilityLevel: 1, pollingIntervalMinutes: 60, sourceType: 'RSS' as const, config: {} };
      const names = ['Dup', 'Dup', 'Dup', 'dup', 'DUP', 'Dup2', 'apple', 'Apple', 'Zed', 'zed'];
      await prisma.newsSource.createMany({
        data: names.map((name, index) => ({
          ...base,
          name,
          sourceUrl: `https://dups.example.com/${index}`,
          feedUrl: `https://dups.example.com/${index}.xml`,
        })),
      });
    });

    it('pages across equal and case-only-different names without gaps or duplicates, in database order', async () => {
      const expected = await prisma.newsSource.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
      const seen: string[] = [];
      let nextUrl: string | null = '/admin/sources?page[size]=3';

      while (nextUrl !== null) {
        const response: request.Response = await request(app.getHttpServer()).get(nextUrl).set(...auth(editorToken));
        expect(response.status).toBe(200);
        seen.push(...response.body.data.map((source: SourceBody) => source.id));
        nextUrl = response.body.links.next;
      }

      expect(new Set(seen).size).toBe(10);
      expect(seen).toEqual(expected.map((row) => row.id));
    });
  });

  describe('health boundaries: the filter and the derivation agree', () => {
    beforeAll(async () => {
      await resetRegistryTables(prisma);
      const checkedAt = new Date('2026-12-01T00:00:00Z');
      const rows = [0, 2, 3, 9, 10, 11].flatMap((failures) =>
        [true, false].map((isChecked) => ({
          name: `f${failures}-${isChecked ? 'checked' : 'never'}`,
          sourceUrl: `https://health.example.com/${failures}/${isChecked}`,
          feedUrl: 'https://health.example.com/feed.xml',
          sourceType: 'RSS' as const,
          reliabilityLevel: 1,
          pollingIntervalMinutes: 60,
          config: {},
          consecutiveFailures: failures,
          lastCheckedAt: isChecked ? checkedAt : null,
        })),
      );
      await prisma.newsSource.createMany({ data: rows });
    });

    it.each(Object.values(SOURCE_HEALTH))('?health=%s returns exactly the sources deriveSourceHealth labels %s', async (inputHealth) => {
      const all = await prisma.newsSource.findMany();
      const expectedNames = all
        .filter((row) => deriveSourceHealth({ lastCheckedAt: row.lastCheckedAt, consecutiveFailures: row.consecutiveFailures }) === inputHealth)
        .map((row) => row.name)
        .sort();

      const response = await request(app.getHttpServer()).get(`/admin/sources?health=${inputHealth}&page[size]=100`).set(...auth(editorToken));

      expect(response.status).toBe(200);
      expect(response.body.data.map((source: SourceBody) => source.name).sort()).toEqual(expectedNames);
      expect(response.body.data.every((source: SourceBody) => source.health.status === inputHealth)).toBe(true);
      expect(expectedNames.length).toBeGreaterThan(0);
    });
  });
  });
});
