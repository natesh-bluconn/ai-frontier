import { decodeCursor, encodeCursor } from './cursor.js';
import { keysetArgs } from './keyset.js';
import { buildPage, rowsToFetch } from './page-builder.js';
import { createPageQuerySchema } from './page-query.schema.js';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './pagination.constants.js';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';

function rawCursor(payload: object): string {
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

describe('cursor', () => {
  it('round-trips a date cursor', () => {
    const inputDate = new Date('2026-12-05T09:30:00.000Z');

    const actual = decodeCursor({ cursor: encodeCursor({ id: ID_A, sortValue: inputDate }), sortKind: 'date' });

    expect(actual).toEqual({ kind: 'date', id: ID_A, sortValue: inputDate });
  });

  it('round-trips a number cursor and an id-only cursor', () => {
    expect(decodeCursor({ cursor: encodeCursor({ id: ID_A, sortValue: 7.5 }), sortKind: 'number' })).toEqual({
      kind: 'number',
      id: ID_A,
      sortValue: 7.5,
    });
    expect(decodeCursor({ cursor: encodeCursor({ id: ID_A }), sortKind: 'none' })).toEqual({ kind: 'none', id: ID_A });
  });

  it('round-trips a string cursor', () => {
    const actual = decodeCursor({ cursor: encodeCursor({ id: ID_A, sortValue: 'Anthropic' }), sortKind: 'string' });

    expect(actual).toEqual({ kind: 'string', id: ID_A, sortValue: 'Anthropic' });
  });

  it('produces url-safe output', () => {
    expect(encodeCursor({ id: ID_A, sortValue: new Date() })).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it.each([
    ['empty', '', 'none'],
    ['not base64 json', 'not-base64-json', 'none'],
    ['wrong shape', rawCursor({ nope: 1 }), 'none'],
    ['non-uuid id', rawCursor({ id: 'abc', sortValue: null }), 'none'],
    ['unparsable date', rawCursor({ id: ID_A, sortValue: 'garbage' }), 'date'],
    ['date kind without sort value', rawCursor({ id: ID_A, sortValue: null }), 'date'],
    ['number kind with text', rawCursor({ id: ID_A, sortValue: 'abc' }), 'number'],
    ['string kind without sort value', rawCursor({ id: ID_A, sortValue: null }), 'string'],
    ['none kind with a sort value', rawCursor({ id: ID_A, sortValue: '5' }), 'none'],
  ] as const)('returns null for a bad cursor: %s', (_name, inputCursor, inputKind) => {
    expect(decodeCursor({ cursor: inputCursor, sortKind: inputKind })).toBeNull();
  });
});

describe('createPageQuerySchema', () => {
  const schema = createPageQuerySchema('date');

  it('applies the default size and no cursor', () => {
    expect(schema.parse({})).toEqual({ size: DEFAULT_PAGE_SIZE, cursor: null });
  });

  it('reads flat bracket keys and decodes the cursor', () => {
    const inputDate = new Date('2026-01-01T00:00:00.000Z');
    const inputCursor = encodeCursor({ id: ID_A, sortValue: inputDate });

    const actual = schema.parse({ 'page[size]': '5', 'page[cursor]': inputCursor });

    expect(actual).toEqual({ size: 5, cursor: { kind: 'date', id: ID_A, sortValue: inputDate } });
  });

  it('reads nested page objects', () => {
    expect(schema.parse({ page: { size: '7' } }).size).toBe(7);
  });

  it('rejects a size above the maximum or below one', () => {
    expect(schema.safeParse({ 'page[size]': String(MAX_PAGE_SIZE + 1) }).success).toBe(false);
    expect(schema.safeParse({ 'page[size]': '0' }).success).toBe(false);
  });

  it('rejects garbage and decodable-but-bad cursors', () => {
    expect(schema.safeParse({ 'page[cursor]': 'garbage' }).success).toBe(false);
    expect(schema.safeParse({ 'page[cursor]': rawCursor({ id: 'x', sortValue: null }) }).success).toBe(false);
    expect(schema.safeParse({ 'page[cursor]': rawCursor({ id: ID_A, sortValue: 'nope' }) }).success).toBe(false);
  });

  it('rejects a cursor of another sort kind', () => {
    const inputCursor = encodeCursor({ id: ID_A });

    expect(schema.safeParse({ 'page[cursor]': inputCursor }).success).toBe(false);
  });
});

describe('keysetArgs', () => {
  const cursorDate = new Date('2026-05-01T00:00:00.000Z');

  it('orders by sort field then id, with no filter on the first page', () => {
    const actual = keysetArgs({ sortField: 'createdAt', direction: 'desc', cursor: null });

    expect(actual).toEqual({ where: {}, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  });

  it('builds the (sort, id) tuple comparison for desc, so ties are split by id', () => {
    const actual = keysetArgs({
      sortField: 'createdAt',
      direction: 'desc',
      cursor: { kind: 'date', id: ID_B, sortValue: cursorDate },
    });

    expect(actual.where).toEqual({
      OR: [{ createdAt: { lt: cursorDate } }, { createdAt: cursorDate, id: { lt: ID_B } }],
    });
  });

  it('flips the comparison for asc', () => {
    const actual = keysetArgs({
      sortField: 'score',
      direction: 'asc',
      cursor: { kind: 'number', id: ID_B, sortValue: 3 },
    });

    expect(actual.where).toEqual({ OR: [{ score: { gt: 3 } }, { score: 3, id: { gt: ID_B } }] });
    expect(actual.orderBy).toEqual([{ score: 'asc' }, { id: 'asc' }]);
  });

  it('pages by id alone when there is no sort field', () => {
    const actual = keysetArgs({ direction: 'asc', cursor: { kind: 'none', id: ID_C } });

    expect(actual).toEqual({ where: { OR: [{ id: { gt: ID_C } }] }, orderBy: [{ id: 'asc' }] });
  });

  it('refuses a sort field with an id-only cursor', () => {
    expect(() => keysetArgs({ sortField: 'createdAt', direction: 'asc', cursor: { kind: 'none', id: ID_A } })).toThrow();
  });
});

describe('buildPage', () => {
  const getCursorFields = (row: { id: string }): { id: string } => ({ id: row.id });

  it('asks the database for one extra row', () => {
    expect(rowsToFetch({ size: 20, cursor: null })).toBe(21);
  });

  it('returns a next link and trims the extra row when more rows exist', () => {
    const inputRows = [{ id: ID_A }, { id: ID_B }, { id: ID_C }];

    const actual = buildPage({
      rows: inputRows,
      query: { size: 2, cursor: null },
      totalCount: 3,
      basePath: '/admin/companies',
      extraParams: { category: 'AI_MODELS', country: undefined },
      getCursorFields,
    });

    expect(actual.data).toEqual([{ id: ID_A }, { id: ID_B }]);
    expect(actual.totalCount).toBe(3);
    const nextUrl = new URL(actual.links.next ?? '', 'http://localhost');
    expect(nextUrl.pathname).toBe('/admin/companies');
    expect(nextUrl.searchParams.get('category')).toBe('AI_MODELS');
    expect(nextUrl.searchParams.get('country')).toBeNull();
    expect(nextUrl.searchParams.get('page[size]')).toBe('2');
    expect(decodeCursor({ cursor: nextUrl.searchParams.get('page[cursor]') ?? '', sortKind: 'none' })).toEqual({
      kind: 'none',
      id: ID_B,
    });
  });

  it('returns a null next link on the last page', () => {
    const actual = buildPage({
      rows: [{ id: ID_A }],
      query: { size: 2, cursor: null },
      totalCount: 1,
      basePath: '/x',
      getCursorFields,
    });

    expect(actual.links.next).toBeNull();
  });

  it('returns an empty page without a next link', () => {
    const actual = buildPage({
      rows: [],
      query: { size: 2, cursor: null },
      totalCount: 0,
      basePath: '/x',
      getCursorFields,
    });

    expect(actual).toEqual({ data: [], links: { next: null }, totalCount: 0 });
  });
});
