import type { DecodedCursor } from './pagination.types.js';

export const SORT_DIRECTION = {
  ASC: 'asc',
  DESC: 'desc',
} as const;
export type SortDirection = (typeof SORT_DIRECTION)[keyof typeof SORT_DIRECTION];

type ComparisonValue = string | Date | number;

function after(params: { direction: SortDirection; value: ComparisonValue }): { gt: ComparisonValue } | { lt: ComparisonValue } {
  return params.direction === SORT_DIRECTION.ASC ? { gt: params.value } : { lt: params.value };
}

/** Shape of the Prisma `where` fragment: AND it with the list's own filters. */
export interface KeysetWhere {
  OR?: Array<Record<string, unknown>>;
}

export interface KeysetArgs {
  where: KeysetWhere;
  orderBy: Array<Record<string, SortDirection>>;
}

export interface KeysetParams {
  /** Column the list is sorted by before `id`. Omit for lists ordered by `id` only. */
  sortField?: string;
  direction: SortDirection;
  cursor: DecodedCursor | null;
}

/**
 * Builds the Prisma `where` + `orderBy` for keyset pagination on the tuple `(sortField, id)`:
 * rows strictly after the cursor are `sort > v OR (sort = v AND id > cursorId)` (flipped for `desc`),
 * so rows with equal sort values are neither skipped nor repeated.
 *
 * ```ts
 * const { where, orderBy } = keysetArgs({ sortField: 'createdAt', direction: 'desc', cursor: page.cursor });
 * const rows = await prisma.company.findMany({
 *   where: { AND: [filters, where] },
 *   orderBy,
 *   take: rowsToFetch(page),
 * });
 * ```
 */
export function keysetArgs(params: KeysetParams): KeysetArgs {
  const { sortField, direction, cursor } = params;
  const orderBy: KeysetArgs['orderBy'] =
    sortField === undefined ? [{ id: direction }] : [{ [sortField]: direction }, { id: direction }];

  if (cursor === null) {
    return { where: {}, orderBy };
  }
  if (sortField === undefined) {
    return { where: { OR: [{ id: after({ direction, value: cursor.id }) }] }, orderBy };
  }
  if (cursor.kind === 'none') {
    throw new Error(`keysetArgs: sortField "${sortField}" needs a cursor of kind date, number or string`);
  }
  return {
    where: {
      OR: [
        { [sortField]: after({ direction, value: cursor.sortValue }) },
        { [sortField]: cursor.sortValue, id: after({ direction, value: cursor.id }) },
      ],
    },
    orderBy,
  };
}
