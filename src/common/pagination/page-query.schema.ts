import { z } from 'zod';
import { decodeCursor } from './cursor.js';
import { DEFAULT_PAGE_SIZE, MAX_CURSOR_LENGTH, MAX_PAGE_SIZE, MIN_PAGE_SIZE } from './pagination.constants.js';
import { CURSOR_SORT_KIND, type CursorSortKind, type PageQuery } from './pagination.types.js';

const SIZE_KEY = 'page[size]';
const CURSOR_KEY = 'page[cursor]';

const nestedPageSchema = z.object({ size: z.unknown().optional(), cursor: z.unknown().optional() });

/**
 * Accepts both a flat query (`{ 'page[size]': '5' }`) and a parsed nested one
 * (`{ page: { size: '5' } }`), depending on the Express query parser.
 */
function flattenPageQuery(input: unknown): unknown {
  if (typeof input !== 'object' || input === null) {
    return input;
  }
  const nested = nestedPageSchema.safeParse(Reflect.get(input, 'page'));
  const flat = {
    [SIZE_KEY]: Reflect.get(input, SIZE_KEY),
    [CURSOR_KEY]: Reflect.get(input, CURSOR_KEY),
  };
  if (!nested.success) {
    return flat;
  }
  return {
    [SIZE_KEY]: flat[SIZE_KEY] ?? nested.data.size,
    [CURSOR_KEY]: flat[CURSOR_KEY] ?? nested.data.cursor,
  };
}

/**
 * Query schema for list endpoints: `?page[size]=20&page[cursor]=<opaque>`.
 * Each list declares how it is sorted, so a cursor that decodes but does not fit
 * (non-UUID id, unparsable date, wrong kind) is a 400, never a database error:
 *
 * - `'none'`: ordered by `id` only
 * - `'date'`: ordered by a date column, then `id`
 * - `'number'`: ordered by a numeric column, then `id`
 *
 * Use as `@Query({ schema: createPageQuerySchema('date') }) page: PageQuery`.
 * Unknown query keys are ignored; validate filters with a separate schema.
 */
export function createPageQuerySchema(sortKind: CursorSortKind = CURSOR_SORT_KIND.NONE) {
  return z
    .preprocess(
      flattenPageQuery,
      z.object({
        [SIZE_KEY]: z.coerce.number().int().min(MIN_PAGE_SIZE).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
        [CURSOR_KEY]: z
          .string()
          .min(1)
          .max(MAX_CURSOR_LENGTH)
          .refine((value) => decodeCursor({ cursor: value, sortKind }) !== null, 'is not a valid cursor')
          .optional(),
      }),
    )
    .transform((parsed): PageQuery => {
      const rawCursor = parsed[CURSOR_KEY];
      return {
        size: parsed[SIZE_KEY],
        cursor: rawCursor === undefined ? null : decodeCursor({ cursor: rawCursor, sortKind }),
      };
    });
}
