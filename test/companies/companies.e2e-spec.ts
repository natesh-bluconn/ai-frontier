import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { ROLE } from '../../src/common/domain/index.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createTestApp } from '../support/create-test-app.js';
import { createUserAndLogin } from '../support/login.js';
import { createTestPrisma, resetAuthTables, resetRegistryTables } from '../support/test-users.js';

interface CompanyBody {
  id: string;
  name: string;
  slug: string;
  category: string;
  country: string | null;
  isActive: boolean;
}

describe('Companies (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaClient;
  let adminToken: string;
  let editorToken: string;

  const auth = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];

  async function createCompany(body: object): Promise<request.Response> {
    return await request(app.getHttpServer()).post('/admin/companies').set(...auth(adminToken)).send(body);
  }

  beforeAll(async () => {
    prisma = createTestPrisma();
    await resetRegistryTables(prisma);
    await resetAuthTables(prisma);
    app = await createTestApp();
    adminToken = await createUserAndLogin({ app, prisma, email: 'admin@companies.test', role: ROLE.ADMIN });
    editorToken = await createUserAndLogin({ app, prisma, email: 'editor@companies.test', role: ROLE.EDITOR });
  });

  afterAll(async () => {
    await app.close();
    await resetRegistryTables(prisma);
    await resetAuthTables(prisma);
    await prisma.$disconnect();
  });

  describe('auth', () => {
    it('returns 401 for anonymous requests on every route', async () => {
      const server = app.getHttpServer();
      const id = '11111111-1111-4111-8111-111111111111';

      const statuses = [
        (await request(server).get('/admin/companies')).status,
        (await request(server).post('/admin/companies').send({})).status,
        (await request(server).get(`/admin/companies/${id}`)).status,
        (await request(server).patch(`/admin/companies/${id}`).send({ isActive: false })).status,
      ];

      expect(statuses).toEqual([401, 401, 401, 401]);
    });

    it('returns 403 for an EDITOR on writes, with the standard error shape', async () => {
      const post = await request(app.getHttpServer())
        .post('/admin/companies')
        .set(...auth(editorToken))
        .send({ name: 'Nope', category: 'AI_LAB' });
      const patch = await request(app.getHttpServer())
        .patch('/admin/companies/11111111-1111-4111-8111-111111111111')
        .set(...auth(editorToken))
        .send({ isActive: false });

      expect(post.status).toBe(403);
      expect(post.body).toMatchObject({ statusCode: 403, error: 'Forbidden' });
      expect(patch.status).toBe(403);
    });

    it('lets an EDITOR read the list', async () => {
      const actual = await request(app.getHttpServer()).get('/admin/companies').set(...auth(editorToken));

      expect(actual.status).toBe(200);
    });
  });

  describe('create', () => {
    it('creates a company as ADMIN with a generated slug and normalized country', async () => {
      const actual = await createCompany({ name: 'Google DeepMind', category: 'AI_LAB', country: 'gb', website: 'https://deepmind.google' });

      expect(actual.status).toBe(201);
      expect(actual.body.data).toMatchObject({ name: 'Google DeepMind', slug: 'google-deepmind', country: 'GB', isActive: true });
    });

    it('answers 409 for a duplicate name, case-insensitively', async () => {
      await createCompany({ name: 'Duplicate Co', category: 'BIG_TECH' });

      const actual = await createCompany({ name: 'duplicate co', category: 'BIG_TECH' });

      expect(actual.status).toBe(409);
      expect(actual.body).toMatchObject({ statusCode: 409, error: 'Conflict' });
    });

    it('suffixes the slug when two different names slugify the same', async () => {
      const first = await createCompany({ name: 'Slug Twin', category: 'AI_LAB' });
      const second = await createCompany({ name: 'Slug-Twin!', category: 'AI_LAB' });

      expect(first.body.data.slug).toBe('slug-twin');
      expect(second.status).toBe(201);
      expect(second.body.data.slug).toBe('slug-twin-2');
    });

    it.each([
      ['missing name', { category: 'AI_LAB' }],
      ['unknown category', { name: 'X1', category: 'NOPE' }],
      ['bad country', { name: 'X2', category: 'AI_LAB', country: 'USA' }],
      ['bad website', { name: 'X3', category: 'AI_LAB', website: 'ftp://x.test' }],
      ['javascript: website', { name: 'X4', category: 'AI_LAB', website: 'javascript:alert(1)' }],
      ['website with credentials', { name: 'X5', category: 'AI_LAB', website: 'https://user:pw@example.com' }],
    ])('answers 400 for %s', async (_name, inputBody) => {
      const actual = await createCompany(inputBody);

      expect(actual.status).toBe(400);
      expect(actual.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    });
  });

  describe('concurrent creates', () => {
    it('lets exactly one of two simultaneous creates with the same name win; the other gets 409', async () => {
      const responses = await Promise.all([
        createCompany({ name: 'Race Co', category: 'AI_LAB' }),
        createCompany({ name: 'Race Co', category: 'AI_LAB' }),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      expect(await prisma.company.count({ where: { name: 'Race Co' } })).toBe(1);
    });

    it('gives simultaneous creates with different names but one slug distinct slugs', async () => {
      const responses = await Promise.all([
        createCompany({ name: 'Slug Race', category: 'AI_LAB' }),
        createCompany({ name: 'Slug-Race', category: 'AI_LAB' }),
        createCompany({ name: 'SLUG RACE!', category: 'AI_LAB' }),
      ]);

      expect(responses.map((response) => response.status)).toEqual([201, 201, 201]);
      const slugs = responses.map((response) => response.body.data.slug);
      expect(new Set(slugs).size).toBe(3);
    });
  });

  describe('detail and update', () => {
    it('does not cascade a deactivation to the company\'s sources', async () => {
      const created = await createCompany({ name: 'Cascade Co', category: 'AI_LAB' });
      const companyId: string = created.body.data.id;
      const source = await prisma.newsSource.create({
        data: {
          name: 'Cascade Source',
          sourceUrl: 'https://cascade.example.com/feed',
          feedUrl: 'https://cascade.example.com/feed.xml',
          sourceType: 'RSS',
          pollingIntervalMinutes: 60,
          reliabilityLevel: 1,
          config: {},
          companyId,
        },
      });

      await request(app.getHttpServer()).patch(`/admin/companies/${companyId}`).set(...auth(adminToken)).send({ isActive: false });

      const after = await prisma.newsSource.findUniqueOrThrow({ where: { id: source.id } });
      expect(after.isActive).toBe(true);
      expect(after.companyId).toBe(companyId);
    });

    it('returns the company by id, 404 for an unknown id and 400 for a malformed id', async () => {
      const created = await createCompany({ name: 'Detail Co', category: 'AI_INFRASTRUCTURE' });
      const id: string = created.body.data.id;

      const found = await request(app.getHttpServer()).get(`/admin/companies/${id}`).set(...auth(editorToken));
      const missing = await request(app.getHttpServer())
        .get('/admin/companies/99999999-9999-4999-8999-999999999999')
        .set(...auth(editorToken));
      const malformed = await request(app.getHttpServer()).get('/admin/companies/not-a-uuid').set(...auth(editorToken));

      expect(found.body.data.id).toBe(id);
      expect(missing.status).toBe(404);
      expect(malformed.status).toBe(400);
    });

    it('deactivates a company with PATCH and keeps its slug when renamed', async () => {
      const created = await createCompany({ name: 'Patch Co', category: 'AI_LAB' });
      const id: string = created.body.data.id;

      const deactivated = await request(app.getHttpServer())
        .patch(`/admin/companies/${id}`)
        .set(...auth(adminToken))
        .send({ isActive: false });
      const renamed = await request(app.getHttpServer())
        .patch(`/admin/companies/${id}`)
        .set(...auth(adminToken))
        .send({ name: 'Patch Company' });

      expect(deactivated.status).toBe(200);
      expect(deactivated.body.data.isActive).toBe(false);
      expect(renamed.body.data).toMatchObject({ name: 'Patch Company', slug: 'patch-co', isActive: false });
    });

    it('answers 409 when renaming onto an existing name, 404 for unknown id, 400 for an empty body', async () => {
      await createCompany({ name: 'Taken Name', category: 'AI_LAB' });
      const other = await createCompany({ name: 'Other Name', category: 'AI_LAB' });
      const id: string = other.body.data.id;

      const conflict = await request(app.getHttpServer()).patch(`/admin/companies/${id}`).set(...auth(adminToken)).send({ name: 'TAKEN NAME' });
      const missing = await request(app.getHttpServer())
        .patch('/admin/companies/99999999-9999-4999-8999-999999999999')
        .set(...auth(adminToken))
        .send({ isActive: false });
      const empty = await request(app.getHttpServer()).patch(`/admin/companies/${id}`).set(...auth(adminToken)).send({});

      expect(conflict.status).toBe(409);
      expect(missing.status).toBe(404);
      expect(empty.status).toBe(400);
    });
  });

  describe('list', () => {
    beforeAll(async () => {
      await resetRegistryTables(prisma);
      const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'];
      for (const [index, name] of names.entries()) {
        await createCompany({
          name,
          category: index % 2 === 0 ? 'AI_LAB' : 'BIG_TECH',
          country: index < 3 ? 'US' : 'IN',
          isActive: index !== 1,
        });
      }
    });

    async function names(query: string): Promise<{ names: string[]; totalCount: number }> {
      const response = await request(app.getHttpServer()).get(`/admin/companies${query}`).set(...auth(editorToken));
      return { names: response.body.data.map((company: CompanyBody) => company.name), totalCount: response.body.totalCount };
    }

    it('filters by category, country and isActive', async () => {
      expect(await names('?category=BIG_TECH')).toEqual({ names: ['Bravo', 'Delta', 'Foxtrot'], totalCount: 3 });
      expect(await names('?country=in')).toEqual({ names: ['Delta', 'Echo', 'Foxtrot', 'Golf'], totalCount: 4 });
      expect(await names('?isActive=false')).toEqual({ names: ['Bravo'], totalCount: 1 });
      expect(await names('?category=AI_LAB&country=US')).toEqual({ names: ['Alpha', 'Charlie'], totalCount: 2 });
    });

    it('answers 400 for an invalid filter', async () => {
      const actual = await request(app.getHttpServer()).get('/admin/companies?category=NOPE').set(...auth(editorToken));

      expect(actual.status).toBe(400);
    });

    it('pages through links.next in name order with the filter preserved', async () => {
      const seen: string[] = [];
      let nextUrl: string | null = '/admin/companies?isActive=true&page[size]=2';
      let pages = 0;

      while (nextUrl !== null) {
        const response: request.Response = await request(app.getHttpServer()).get(nextUrl).set(...auth(editorToken));
        expect(response.status).toBe(200);
        expect(response.body.totalCount).toBe(6);
        seen.push(...response.body.data.map((company: CompanyBody) => company.name));
        nextUrl = response.body.links.next;
        pages += 1;
      }

      expect(pages).toBe(3);
      expect(seen).toEqual(['Alpha', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf']);
    });

    it('answers 400 for a tampered cursor', async () => {
      const cursor = Buffer.from(JSON.stringify({ id: 'nope', sortValue: 'Alpha' })).toString('base64url');

      const actual = await request(app.getHttpServer()).get(`/admin/companies?page[cursor]=${cursor}`).set(...auth(editorToken));

      expect(actual.status).toBe(400);
    });
  });
});
