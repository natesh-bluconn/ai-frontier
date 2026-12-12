export const CURSOR_SORT_KIND = {
  NONE: 'none',
  DATE: 'date',
  NUMBER: 'number',
  STRING: 'string',
} as const;
export type CursorSortKind = (typeof CURSOR_SORT_KIND)[keyof typeof CURSOR_SORT_KIND];

/** A validated cursor: `id` is a UUID and `sortValue` is already parsed for the list's sort kind. */
export type DecodedCursor =
  | { kind: 'none'; id: string }
  | { kind: 'date'; id: string; sortValue: Date }
  | { kind: 'number'; id: string; sortValue: number }
  | { kind: 'string'; id: string; sortValue: string };

export interface PageQuery {
  size: number;
  cursor: DecodedCursor | null;
}

export interface PageLinks {
  next: string | null;
}

export interface Page<T> {
  data: T[];
  links: PageLinks;
  totalCount: number;
}
