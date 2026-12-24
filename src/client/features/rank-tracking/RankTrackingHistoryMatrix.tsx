import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CircleSlash, History } from "lucide-react";
import { useIntl } from "react-intl";
import { sort } from "remeda";
import type { RankPositionMatrixCell } from "@/serverFunctions/rank-tracking";
import { TablePagination } from "@/client/components/table/TablePagination";
import { Empty } from "@/client/ui/empty";
import { cn } from "@/client/ui/lib/utils";
import { SkeletonList } from "@/client/ui/skeleton";
import { POSITION_BANDS } from "./positionBands";
import { formatDateTick } from "./RankTrackingTrendChart";
import { NoValue } from "./RankTrackingTableParts";
import { UnusualResultsMark } from "./UnreliableCheck";
import { parseRankTimestamp } from "./rankTimestamps";
import {
  RANK_TABLE_DEFAULT_PAGE_SIZE,
  RANK_TABLE_PAGE_SIZES,
  visibleRankTablePage,
} from "./rankTablePaging";

/** The tint of a position, on the distribution chart's scale. */
const TINTS = [
  { max: 3, className: "bg-primary text-primary-foreground" },
  { max: 10, className: "bg-primary/30" },
  { max: 20, className: "bg-primary/12" },
];

/** Opens the table on the newest check, which is its last column. */
function scrollToLatest(box: HTMLDivElement | null) {
  if (box) box.scrollLeft = box.scrollWidth;
}

/**
 * "By date" view: keyword rows × recent check columns, each cell the position
 * on that date with its change vs the previous check. This is the pivoted
 * history table users want for client reporting ("look — we won 5 positions").
 */
export function RankTrackingHistoryMatrix({
  cells,
  isLoading,
  keywords,
}: {
  cells: RankPositionMatrixCell[];
  isLoading: boolean;
  keywords: { trackingKeywordId: string; keyword: string }[];
}) {
  const intl = useIntl();
  const { runs, cellByKeyword } = useMemo(() => buildMatrix(cells), [cells]);
  // A new keyword list (filters changed) starts again on the first page.
  const pageKey = `${keywords.length}:${keywords[0]?.trackingKeywordId ?? ""}`;
  const [paging, setPaging] = useState({
    page: 1,
    pageSize: RANK_TABLE_DEFAULT_PAGE_SIZE,
    key: pageKey,
  });
  const page = visibleRankTablePage(paging, pageKey, keywords.length);

  if (isLoading) {
    return (
      <SkeletonList
        className="p-5"
        label={intl.formatMessage({ id: "ui.loading" })}
      />
    );
  }

  if (runs.length === 0 || keywords.length === 0) {
    return (
      <Empty
        icon={<History />}
        title={intl.formatMessage({
          id:
            runs.length === 0
              ? "rank.charts.empty.none"
              : "rank.table.empty.noMatch",
        })}
        description={
          runs.length === 0
            ? intl.formatMessage({ id: "rank.charts.empty.noneBody" })
            : undefined
        }
      />
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-5 py-2.5 text-xs text-muted-foreground">
        {POSITION_BANDS.slice(0, TINTS.length).map((band, index) => (
          <span key={band.key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn("size-3 rounded-[4px]", TINTS[index].className)}
            />
            {intl.formatMessage({ id: band.messageId })}
          </span>
        ))}
      </div>
      <div ref={scrollToLatest} className="overflow-x-auto">
        <table className="table table-sm [&_tr>*:last-child]:pr-5">
          <thead>
            <tr>
              {/* Unconstrained keyword column absorbs the slack when only a few
                check columns exist, so sparse history doesn't stretch oddly. */}
              <th className="sticky left-0 z-10 w-full bg-card pl-5 max-md:shadow-[1px_0_0_var(--color-border)]">
                {intl.formatMessage({ id: "rank.table.column.keyword" })}
              </th>
              {runs.map((r) => (
                <th
                  key={r.runId}
                  className="min-w-22 text-right whitespace-nowrap"
                >
                  {formatDateTick(intl, parseRankTimestamp(r.checkedAt))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keywords
              .slice((page - 1) * paging.pageSize, page * paging.pageSize)
              .map((kw) => {
                const byRun = cellByKeyword.get(kw.trackingKeywordId);
                return (
                  <tr key={kw.trackingKeywordId}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 min-w-36 bg-card pl-5 text-left font-medium max-md:shadow-[1px_0_0_var(--color-border)] md:whitespace-nowrap"
                    >
                      {kw.keyword}
                    </th>
                    {runs.map((r, i) => {
                      // No cell at all means the keyword wasn't tracked yet.
                      const cell = byRun?.get(r.runId);
                      return (
                        <td key={r.runId} className="text-right">
                          {cell?.checked === false ? (
                            <NotCheckedCell />
                          ) : cell?.suspect ? (
                            <span className="inline-grid w-7 place-items-center">
                              <UnusualResultsMark />
                            </span>
                          ) : (
                            <MatrixCell
                              position={cell?.position ?? null}
                              previous={previousTrustedPosition(byRun, runs, i)}
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {keywords.length > RANK_TABLE_PAGE_SIZES[0] && (
        <TablePagination
          page={page}
          pageSize={paging.pageSize}
          pageSizes={RANK_TABLE_PAGE_SIZES}
          totalCount={keywords.length}
          hasNextPage={page * paging.pageSize < keywords.length}
          isLoading={false}
          onPageChange={(next) =>
            setPaging({ ...paging, page: next, key: pageKey })
          }
          onPageSizeChange={(next) =>
            setPaging({ page: 1, pageSize: next, key: pageKey })
          }
        />
      )}
    </>
  );
}

function NotCheckedCell() {
  const intl = useIntl();
  return (
    <span
      className="inline-grid w-7 cursor-help place-items-center align-middle text-muted-foreground/70"
      role="img"
      aria-label={intl.formatMessage({ id: "rank.charts.notChecked" })}
      title={intl.formatMessage({ id: "rank.charts.notCheckedHint" })}
    >
      <CircleSlash className="size-3.5" aria-hidden />
    </span>
  );
}

function MatrixCell({
  position,
  previous,
}: {
  position: number | null;
  previous: number | null;
}) {
  const intl = useIntl();
  if (position === null) {
    return (
      <span className="inline-grid w-7 place-items-center">
        <NoValue
          title={intl.formatMessage({ id: "rank.charts.notFoundHint" })}
        />
      </span>
    );
  }
  // Only show a change arrow when both checks ranked (no subtracting through a
  // null, matching the rest of the rank-tracking UI).
  const change = previous !== null ? previous - position : 0;
  const Arrow = change > 0 ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-center justify-end gap-1.5 text-[13px] tabular-nums">
      {change !== 0 && (
        <span
          className={cn(
            "inline-flex items-center text-[11px] font-medium [&_svg]:size-2.5",
            change > 0
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-red-700 dark:text-red-300",
          )}
        >
          <Arrow aria-hidden />
          {intl.formatNumber(Math.abs(change))}
        </span>
      )}
      <span
        className={cn(
          "grid h-6 min-w-7 place-items-center rounded-md px-1 font-medium",
          TINTS.find((tint) => position <= tint.max)?.className,
        )}
      >
        {intl.formatNumber(position)}
      </span>
    </span>
  );
}

interface MatrixRun {
  runId: string;
  checkedAt: string;
}

/**
 * The position in the check before run `index`, looking past checks that got an
 * unusual results page so a real change after one still shows.
 */
export function previousTrustedPosition(
  byRun: Map<string, RankPositionMatrixCell> | undefined,
  runs: MatrixRun[],
  index: number,
): number | null {
  for (let i = index - 1; i >= 0; i--) {
    const cell = byRun?.get(runs[i].runId);
    if (!cell?.suspect) return cell?.position ?? null;
  }
  return null;
}

/** Distinct completed runs in a matrix payload (= history columns). */
export function countMatrixRuns(cells: RankPositionMatrixCell[]): number {
  return new Set(cells.map((c) => c.runId)).size;
}

function buildMatrix(cells: RankPositionMatrixCell[]): {
  runs: MatrixRun[];
  cellByKeyword: Map<string, Map<string, RankPositionMatrixCell>>;
} {
  const runMap = new Map<string, string>(); // runId -> checkedAt
  const cellByKeyword = new Map<string, Map<string, RankPositionMatrixCell>>();
  for (const c of cells) {
    runMap.set(c.runId, c.checkedAt);
    let byRun = cellByKeyword.get(c.trackingKeywordId);
    if (!byRun) {
      byRun = new Map();
      cellByKeyword.set(c.trackingKeywordId, byRun);
    }
    byRun.set(c.runId, c);
  }
  const runs = sort(
    [...runMap.entries()].map(([runId, checkedAt]) => ({ runId, checkedAt })),
    (a, b) => a.checkedAt.localeCompare(b.checkedAt),
  );
  return { runs, cellByKeyword };
}
