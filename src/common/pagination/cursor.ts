import { z } from 'zod';
import { MAX_CURSOR_LENGTH } from './pagination.constants.js';
import { CURSOR_SORT_KIND, type CursorSortKind, type DecodedCursor } from './pagination.types.js';

const cursorPayloadSchema = z.object({
  id: z.uuid(),
  sortValue: z.string().min(1).nullable().default(null),
});

export interface CursorFields {
  id: string;
  /** The sort column value of the last row of the page. `Date` and `number` are serialised. */
  sortValue?: Date | number | string | null;
}

function serializeSortValue(value: Date | number | string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return value instanceof Date ? value.toISOString() : String(value);
}

export function encodeCursor(fields: CursorFields): string {
  const payload = { id: fields.id, sortValue: serializeSortValue(fields.sortValue) };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function parseDecoded(params: { id: string; sortValue: string | null; sortKind: CursorSortKind }): DecodedCursor | null {
  const { id, sortValue, sortKind } = params;
  if (sortKind === CURSOR_SORT_KIND.NONE) {
    return sortValue === null ? { kind: 'none', id } : null;
  }
  if (sortValue === null) {
    return null;
  }
  if (sortKind === CURSOR_SORT_KIND.DATE) {
    const date = new Date(sortValue);
    return Number.isNaN(date.getTime()) ? null : { kind: 'date', id, sortValue: date };
  }
  if (sortKind === CURSOR_SORT_KIND.STRING) {
    return { kind: 'string', id, sortValue };
  }
  const parsedNumber = Number(sortValue);
  return Number.isFinite(parsedNumber) ? { kind: 'number', id, sortValue: parsedNumber } : null;
}

/**
 * Returns `null` for a malformed, tampered or wrong-kind cursor (bad JSON, non-UUID id,
 * unparsable date or number), so callers answer 400 and never reach the database.
 */
export function decodeCursor(params: { cursor: string; sortKind: CursorSortKind }): DecodedCursor | null {
  const { cursor, sortKind } = params;
  if (cursor.length === 0 || cursor.length > MAX_CURSOR_LENGTH) {
    return null;
  }
  try {
    const json: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const parsed = cursorPayloadSchema.safeParse(json);
    if (!parsed.success) {
      return null;
    }
    return parseDecoded({ id: parsed.data.id, sortValue: parsed.data.sortValue, sortKind });
  } catch {
    return null;
  }
}
