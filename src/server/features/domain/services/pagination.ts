/**
 * Whether a further page exists for a provider-paginated list.
 *
 * `fetchedCount` MUST be the raw provider row count for this page
 * (`response.items.length`), never the count after mapping/filtering. Callers
 * drop rows the mapper cannot use, so a full provider page that maps to fewer
 * usable rows would otherwise read as "short page" and end pagination early —
 * silently hiding every later page. Same reason `searchPerformance.ts` derives
 * `hasNextPage` from the fetched rows before slicing.
 *
 * A short or empty page ends the list whatever `totalCount` says: the provider's
 * total can overshoot the rows it returns, which would offer a page that is
 * empty. On a full page `totalCount` decides when it is known.
 */
export function computeHasMore(
  offset: number,
  fetchedCount: number,
  totalCount: number | null | undefined,
  pageSize: number,
): boolean {
  if (fetchedCount < pageSize) return false;
  return totalCount == null || offset + fetchedCount < totalCount;
}

/**
 * The provider's total, lowered to the real count once a short page shows where
 * the list ends. An empty page past the first keeps the provider's figure: the
 * end was somewhere before it, but not observed.
 */
export function observedTotalCount(
  offset: number,
  fetchedCount: number,
  totalCount: number | null,
  pageSize: number,
): number | null {
  const sawEnd = fetchedCount < pageSize && (fetchedCount > 0 || offset === 0);
  return sawEnd && totalCount != null
    ? Math.min(totalCount, offset + fetchedCount)
    : totalCount;
}
