import { useMemo, useState } from "react";
import { CircleSlash, Loader2 } from "lucide-react";
import { useIntl } from "react-intl";
import type { RankPositionMatrixCell } from "@/serverFunctions/rank-tracking";
import { formatDateTick } from "./RankTrackingTrendChart";
import { parseRankTimestamp } from "./rankTimestamps";
import { sort } from "remeda";
import { TablePagination } from "@/client/components/table/TablePagination";
import {
  RANK_TABLE_DEFAULT_PAGE_SIZE,
  RANK_TABLE_PAGE_SIZES,
  visibleRankTablePage,
} from "./rankTablePaging";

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
      <div className="flex items-center justify-center p-8">
        <Loader2 className="size-5 animate-spin text-base-content/50" />
      </div>
    );
  }

  if (runs.length === 0 || keywords.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-base-300 p-10 text-center text-sm text-base-content/55">
        {intl.formatMessage({ id: "rank.charts.historyMatrix.empty" })}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-base-300">
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              {/* Unconstrained keyword column absorbs the slack when only a few
                check columns exist, so sparse history doesn't stretch oddly. */}
              <th className="sticky left-0 z-10 bg-base-100 w-full">
                {intl.formatMessage({
                  id: "rank.charts.historyMatrix.keywordHeader",
                })}
              </th>
              {runs.map((r) => (
                <th
                  key={r.runId}
                  className="w-24 whitespace-nowrap text-right text-xs font-medium text-base-content/60"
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
                    <td className="sticky left-0 z-10 bg-base-100 whitespace-nowrap font-medium">
                      {kw.keyword}
                    </td>
                    {runs.map((r, i) => {
                      // No cell at all means the keyword wasn't tracked yet.
                      const cell = byRun?.get(r.runId);
                      const position = cell?.position ?? null;
                      const previous =
                        i > 0
                          ? (byRun?.get(runs[i - 1].runId)?.position ?? null)
                          : undefined;
                      return (
                        <td key={r.runId} className="text-right">
                          {cell?.checked === false ? (
                            <NotCheckedCell />
                          ) : (
                            <MatrixCell
                              position={position}
                              previous={previous}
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
    </div>
  );
}

function NotCheckedCell() {
  const intl = useIntl();
  return (
    <span
      className="inline-flex cursor-help align-middle text-base-content/40"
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
  previous: number | null | undefined;
}) {
  const intl = useIntl();
  if (position === null) {
    return (
      <span
        className="text-base-content/30"
        title={intl.formatMessage({ id: "rank.charts.notFoundHint" })}
      >
        —
      </span>
    );
  }
  // Only show a change arrow when both checks ranked (no subtracting through a
  // null, matching the rest of the rank-tracking UI).
  const change =
    previous != null && previous !== undefined ? previous - position : null;
  return (
    <span className="inline-flex items-center justify-end gap-1 font-mono text-xs">
      <span>{intl.formatNumber(position)}</span>
      {change != null && change > 0 && (
        <span className="text-success">▲{intl.formatNumber(change)}</span>
      )}
      {change != null && change < 0 && (
        <span className="text-warning">▼{intl.formatNumber(-change)}</span>
      )}
    </span>
  );
}

interface MatrixRun {
  runId: string;
  checkedAt: string;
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
