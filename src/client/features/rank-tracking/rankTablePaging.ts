// A tracker holds up to 1,000 keywords per tracker, too many rows to draw at
// once. Sorting, filters, selection and exports still cover every row; only
// drawing is paged.
export const RANK_TABLE_PAGE_SIZES = [50, 100, 250] as const;
export const RANK_TABLE_DEFAULT_PAGE_SIZE = 100;

type RankTablePaging = {
  page: number;
  pageSize: number;
  /** The sort and filters the page was chosen under. */
  key: string;
};

/**
 * The 1-based page to draw. A page belongs to one sort and one set of filters:
 * under another the table shows its first page. A page past the end (rows
 * removed, or a refetch returned fewer) falls back to the last page.
 */
export function visibleRankTablePage(
  paging: RankTablePaging,
  currentKey: string,
  rowCount: number,
): number {
  if (paging.key !== currentKey) return 1;
  const lastPage = Math.max(1, Math.ceil(rowCount / paging.pageSize));
  return Math.min(Math.max(1, paging.page), lastPage);
}
