import type { UseQueryResult } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { PositionRangeSelect } from "@/client/features/search-performance/PositionRangeSelect";
import type { StrikingReport } from "@/client/features/search-performance/SearchPerformanceColumns";
import { StrikingDistanceTable } from "@/client/features/search-performance/SearchPerformanceParts";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import {
  DEFAULT_POSITION_RANGE,
  type PositionRange,
} from "@/types/schemas/search-performance";

/** The striking-distance tab: position band picker, then its rows or state. */
export function StrikingDistancePanel({
  projectId,
  query,
  range,
  onRangeChange,
}: {
  projectId: string;
  query: UseQueryResult<StrikingReport | { connected: false }>;
  range: PositionRange;
  onRangeChange: (range: PositionRange) => void;
}) {
  const intl = useIntl();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <PositionRangeSelect range={range} onChange={onRangeChange} />
        {query.isFetching ? (
          <Loader2 className="size-4 animate-spin text-base-content/40" />
        ) : null}
      </div>
      {query.isPending ? (
        <p className="p-6 text-sm text-base-content/60">
          <FormattedMessage id="searchPerf.tableLoading" />
        </p>
      ) : !query.data?.connected ? (
        <div className="p-4">
          <div role="alert" className="alert alert-error">
            <span className="text-sm">
              {getLocalizedErrorMessage(
                intl,
                query.error,
                intl.formatMessage({ id: "common.error.default" }),
              )}
            </span>
          </div>
        </div>
      ) : query.data.rows.length === 0 ? (
        <p className="p-6 text-sm text-base-content/60">
          <FormattedMessage
            id={
              range.minPosition === DEFAULT_POSITION_RANGE.minPosition &&
              range.maxPosition === DEFAULT_POSITION_RANGE.maxPosition
                ? "searchPerf.striking.empty"
                : "searchPerf.striking.emptyRange"
            }
          />
        </p>
      ) : (
        <>
          <p className="px-4 pt-3 text-sm text-base-content/60">
            <FormattedMessage
              id="searchPerf.striking.explanation"
              values={{
                min: intl.formatNumber(range.minPosition),
                max:
                  range.maxPosition === null
                    ? "none"
                    : intl.formatNumber(range.maxPosition),
              }}
            />
            {query.data.hasMore ? (
              <>
                {" "}
                <FormattedMessage
                  id="searchPerf.striking.capped"
                  values={{ count: query.data.rows.length }}
                />
              </>
            ) : null}
          </p>
          <StrikingDistanceTable projectId={projectId} rows={query.data.rows} />
        </>
      )}
    </>
  );
}
