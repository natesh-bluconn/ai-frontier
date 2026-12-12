import { Controller, Get, type INestApplication, Module, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaModule } from '../../src/common/prisma/prisma.module.js';
import { PrismaService } from '../../src/common/prisma/prisma.service.js';
import {
  buildPage,
  createPageQuerySchema,
  keysetArgs,
  rowsToFetch,
  type Page,
  type PageQuery,
} from '../../src/common/pagination/index.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createTestApp } from '../support/create-test-app.js';
import { createTestPrisma, resetAuthTables } from '../support/test-users.js';

interface UserListItem {
  id: string;
  email: string;
}

// Test-only list over the users table, sorted by createdAt desc then id desc, using the shared keyset helper.
@Public()
@Controller('test-only/users')
class TestUsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query({ schema: createPageQuerySchema('date') }) page: PageQuery): Promise<Page<UserListItem>> {
    const { where, orderBy } = keysetArgs({ sortField: 'createdAt', direction: 'desc', cursor: page.cursor });
    const [rows, totalCount] = await Promise.all([
      this.prisma.user.findMany({ where, orderBy, take: rowsToFetch(page) }),
      this.prisma.user.count(),
    ]);
    return buildPage({
      rows: rows.map((row) => ({ id: row.id, email: row.email, createdAt: row.createdAt })),
      query: page,
      totalCount,
      basePath: '/test-only/users',
      getCursorFields: (row) => ({ id: row.id, sortValue: row.createdAt }),
    });
  }
}

@Module({ imports: [PrismaModule], controllers: [TestUsersController] })
class TestUsersModule {}

function rawCursor(payload: object): string {
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

describe('Pagination (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaClient;
  const USER_COUNT = 11;
  const PAGE_SIZE = 3;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await resetAuthTables(prisma);
    // Three distinct timestamps, with many rows sharing each one, to exercise ties.
    const timestamps = [new Date('2026-01-01T00:00:00Z'), new Date('2026-01-02T00:00:00Z'), new Date('2026-01-03T00:00:00Z')];
    await prisma.user.createMany({
      data: Array.from({ length: USER_COUNT }, (_, index) => ({
        email: `user${index}@page.test`,
        passwordHash: 'x',
        role: 'EDITOR' as const,
        createdAt: timestamps[index % timestamps.length],
      })),
    });
    app = await createTestApp([TestUsersModule]);
  });

  afterAll(async () => {
    await app.close();
    await resetAuthTables(prisma);
    await prisma.$disconnect();
  });

  it('follows links.next to the end: every row exactly once, in order, no gaps or duplicates', async () => {
    const expected = await prisma.user.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
    const seenIds: string[] = [];
    let nextUrl: string | null = `/test-only/users?page[size]=${PAGE_SIZE}`;
    let pages = 0;

    while (nextUrl !== null) {
      const response: request.Response = await request(app.getHttpServer()).get(nextUrl);
      expect(response.status).toBe(200);
      expect(response.body.totalCount).toBe(USER_COUNT);
      seenIds.push(...response.body.data.map((item: UserListItem) => item.id));
      nextUrl = response.body.links.next;
      pages += 1;
    }

    expect(pages).toBe(Math.ceil(USER_COUNT / PAGE_SIZE));
    expect(new Set(seenIds).size).toBe(seenIds.length);
    expect(seenIds).toEqual(expected.map((row) => row.id));
  });

  it('rejects an oversized page with the standard 400 shape', async () => {
    const actual = await request(app.getHttpServer()).get('/test-only/users?page[size]=1000');

    expect(actual.status).toBe(400);
    expect(actual.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
  });

  it.each([
    ['garbage', 'garbage'],
    ['a decodable cursor with a non-uuid id', rawCursor({ id: 'not-a-uuid', sortValue: '2026-01-01T00:00:00.000Z' })],
    ['a decodable cursor with an unparsable date', rawCursor({ id: '11111111-1111-4111-8111-111111111111', sortValue: 'not-a-date' })],
    ['a decodable cursor without a sort value', rawCursor({ id: '11111111-1111-4111-8111-111111111111', sortValue: null })],
  ])('answers 400, not 500, for %s', async (_name, inputCursor) => {
    const actual = await request(app.getHttpServer()).get(`/test-only/users?page[cursor]=${inputCursor}`);

    expect(actual.status).toBe(400);
    expect(actual.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
  });
});
