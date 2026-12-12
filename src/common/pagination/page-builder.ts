import { type CursorFields, encodeCursor } from './cursor.js';
import type { Page, PageQuery } from './pagination.types.js';

export interface BuildPageParams<T> {
  /** Rows fetched with `take: size + 1`; the extra row only signals that a next page exists. */
  rows: readonly T[];
  query: PageQuery;
  totalCount: number;
  /** Public path of the list, e.g. `/admin/companies`. */
  basePath: string;
  /** Extra query params to keep in `links.next` (filters). */
  extraParams?: Readonly<Record<string, string | undefined>>;
  getCursorFields: (row: T) => CursorFields;
}

/** Number of rows to request from the database for a page: `size + 1`. */
export function rowsToFetch(query: PageQuery): number {
  return query.size + 1;
}

export function buildPage<T>(params: BuildPageParams<T>): Page<T> {
  const { rows, query, totalCount, basePath, extraParams = {}, getCursorFields } = params;
  const hasNextPage = rows.length > query.size;
  const data = rows.slice(0, query.size);
  const lastRow = data.at(-1);
  if (!hasNextPage || lastRow === undefined) {
    return { data, links: { next: null }, totalCount };
  }

  const pairs: string[] = [];
  for (const [key, value] of Object.entries(extraParams)) {
    if (value !== undefined) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
  }
  // Brackets stay literal so the link matches the documented `page[cursor]=` form.
  pairs.push(`page[cursor]=${encodeURIComponent(encodeCursor(getCursorFields(lastRow)))}`);
  pairs.push(`page[size]=${query.size}`);
  return { data, links: { next: `${basePath}?${pairs.join('&')}` }, totalCount };
}
