import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { ImproveButton } from "@/client/features/search-improvement/ImproveButton";
import {
  formatCount,
  formatPosition,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import {
  dropsQueryOptions,
  type FilterInput,
} from "@/client/features/search-performance/searchPerformanceQueries";
import type { getSearchPerformanceDrops } from "@/serverFunctions/searchPerformance";
import { Badge, type BadgeTone } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { SkeletonList } from "@/client/ui/skeleton";
import type { MessageId } from "@/client/i18n/messages";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { readableUrl } from "@/client/lib/readable-url";
import type { DropCause, SearchDrop } from "@/shared/search-improvement";
import type { SearchPerformanceTableDimension } from "@/types/schemas/search-performance";

type DropsReport = Extract<
  Awaited<ReturnType<typeof getSearchPerformanceDrops>>,
  { connected: true }
>;

const CAUSE_TONES: Record<DropCause, BadgeTone> = {
  gone: "danger",
  ranking: "warning",
  demand: "neutral",
  ctr: "info",
};
const CAUSE_IDS: Record<DropCause, MessageId> = {
  gone: "searchPerf.drops.cause.gone",
  ranking: "searchPerf.drops.cause.ranking",
  demand: "searchPerf.drops.cause.demand",
  ctr: "searchPerf.drops.cause.ctr",
};

/** Pages or queries that lost clicks against the period before. */
export function SearchDropsPanel({
  projectId,
  filters,
  hasQueries,
  dimension,
  onDimensionChange,
  onShowQueries,
}: {
  projectId: string;
  filters: FilterInput;
  hasQueries: boolean;
  dimension: SearchPerformanceTableDimension;
  onDimensionChange: (dimension: SearchPerformanceTableDimension) => void;
  /** Look at which searches one page lost. */
  onShowQueries: (page: string) => void;
}) {
  const intl = useIntl();
  const query = useQuery(dropsQueryOptions(projectId, dimension, filters));

  return (
    <div className="space-y-3 p-4 text-sm">
      {hasQueries ? (
        <SegmentedControl
          aria-label={intl.formatMessage({ id: "searchPerf.tab.drops" })}
          size="sm"
          value={dimension}
          onValueChange={(next) =>
            onDimensionChange(next === "query" ? "query" : "page")
          }
          options={[
            {
              value: "page",
              label: intl.formatMessage({ id: "searchPerf.tab.pages" }),
            },
            {
              value: "query",
              label: intl.formatMessage({ id: "searchPerf.tab.queries" }),
            },
          ]}
        />
      ) : null}
      {query.isPending ? (
        <SkeletonList rows={4} />
      ) : !query.data?.connected ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            query.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : (
        <DropsBody
          projectId={projectId}
          dimension={dimension}
          report={query.data}
          onShowQueries={hasQueries ? onShowQueries : null}
        />
      )}
    </div>
  );
}

function DropsBody({
  projectId,
  dimension,
  report,
  onShowQueries,
}: {
  projectId: string;
  dimension: SearchPerformanceTableDimension;
  report: DropsReport;
  onShowQueries: ((page: string) => void) | null;
}) {
  const intl = useIntl();
  const day = (date: string) =>
    intl.formatDate(date, { dateStyle: "medium", timeZone: "UTC" });
  const { drops, range, previous } = report;
  const period = {
    start: day(range.startDate),
    end: day(range.endDate),
    prevStart: day(previous.startDate),
    prevEnd: day(previous.endDate),
  };
  if (drops.length === 0) {
    return (
      <Empty
        icon={<ShieldCheck />}
        title={intl.formatMessage({ id: "searchPerf.drops.empty.title" })}
        description={intl.formatMessage(
          { id: "searchPerf.drops.empty" },
          period,
        )}
      />
    );
  }
  return (
    <>
      <p className="text-[13px] text-muted-foreground">
        <FormattedMessage id="searchPerf.drops.explanation" values={period} />
      </p>
      <DropsTable
        projectId={projectId}
        dimension={dimension}
        drops={drops}
        onShowQueries={onShowQueries}
      />
    </>
  );
}

function DropsTable({
  projectId,
  dimension,
  drops,
  onShowQueries,
}: {
  projectId: string;
  dimension: SearchPerformanceTableDimension;
  drops: SearchDrop[];
  onShowQueries: ((page: string) => void) | null;
}) {
  const intl = useIntl();
  const count = (value: number) => formatCount(intl, value);
  const position = (value: number | null) =>
    value === null ? "–" : formatPosition(intl, value);
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>
              <FormattedMessage
                id={
                  dimension === "page"
                    ? "searchPerf.metric.page"
                    : "searchPerf.metric.query"
                }
              />
            </th>
            <th className="text-right">
              <FormattedMessage id="searchPerf.drops.lost" />
            </th>
            <th className="text-right">
              <FormattedMessage id="searchPerf.metric.clicks" />
            </th>
            <th className="text-right">
              <FormattedMessage id="searchPerf.metric.impressions" />
            </th>
            <th className="text-right">
              <FormattedMessage id="searchPerf.metric.avgPosition" />
            </th>
            <th>
              <FormattedMessage id="searchPerf.drops.cause" />
            </th>
            <th />
          </tr>
        </thead>
        <tbody>
          {drops.map((drop) => (
            <tr key={drop.key}>
              <td className="max-w-xs min-w-40">
                {dimension === "page" ? (
                  <SafeExternalLink
                    url={drop.key}
                    label={readableUrl(drop.key)}
                    className="break-all underline-offset-2 hover:underline"
                  />
                ) : (
                  <>
                    <span className="break-words">{drop.key}</span>
                    {drop.page ? (
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={drop.page}
                      >
                        {readableUrl(drop.page)}
                      </span>
                    ) : null}
                  </>
                )}
              </td>
              <td className="text-right font-medium text-error tabular-nums">
                {intl.formatNumber(drop.after.clicks - drop.before.clicks)}
              </td>
              <Change
                before={count(drop.before.clicks)}
                after={count(drop.after.clicks)}
              />
              <Change
                before={count(drop.before.impressions)}
                after={count(drop.after.impressions)}
              />
              <Change
                before={position(drop.before.position)}
                after={position(drop.after.position)}
              />
              <td className="whitespace-nowrap">
                <Badge size="sm" tone={CAUSE_TONES[drop.cause]}>
                  <FormattedMessage id={CAUSE_IDS[drop.cause]} />
                </Badge>
              </td>
              <td className="text-right whitespace-nowrap">
                {dimension === "page" ? (
                  onShowQueries ? (
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => onShowQueries(drop.key)}
                    >
                      <FormattedMessage id="searchPerf.drops.showQueries" />
                    </Button>
                  ) : null
                ) : drop.page ? (
                  <ImproveButton
                    projectId={projectId}
                    pageUrl={drop.page}
                    query={drop.key}
                  />
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Change({ before, after }: { before: string; after: string }) {
  return (
    <td className="text-right whitespace-nowrap tabular-nums">
      <span className="text-muted-foreground">{before}</span>
      {" → "}
      {after}
    </td>
  );
}
