import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { FormattedMessage, FormattedNumber, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { StatStrip } from "@/client/components/StatStrip";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Alert } from "@/client/ui/alert";
import { Progress } from "@/client/ui/progress";
import { Skeleton } from "@/client/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/client/ui/tabs";
import { getLocalRunGrid } from "@/serverFunctions/local-seo";
import type { LocalGridSummary } from "@/server/features/local-seo/localRankAggregation";
import {
  isLocalRunActive,
  localGridSpanKm,
  type LocalDistanceUnit,
} from "@/shared/local-seo";
import { LocalCompetitorList } from "./LocalCompetitorList";
import { LocalPointPanel } from "./LocalPointPanel";
import { LocalGridGround, LocalRankHeatmap } from "./LocalRankHeatmap";
import { formatDistance, pointErrorId, SOURCE_IDS } from "./localSeoLabels";

// Two columns from lg up. Below it the columns dissolve and `order` puts the
// picked point right after the grid.
const COLUMNS =
  "flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start";
const COLUMN = "contents min-w-0 lg:block lg:space-y-6";

/** One run: its numbers, the grid, the picked point and who else is listed. */
export function LocalRunView({
  projectId,
  trackerId,
  runId,
  gridSize,
  unit,
  aside,
}: {
  projectId: string;
  trackerId: string;
  runId: string;
  /** The tracker's grid, drawn while the run loads. */
  gridSize: number;
  unit: LocalDistanceUnit;
  /** What sits under the picked point: the history and the setup. */
  aside: ReactNode;
}) {
  const intl = useIntl();
  const [keywordIndex, setKeywordIndex] = useState(0);
  const [picked, setPicked] = useState<{ row: number; col: number } | null>(
    null,
  );
  const query = useQuery({
    queryKey: ["localRunGrid", projectId, trackerId, runId],
    queryFn: () => getLocalRunGrid({ data: { projectId, trackerId, runId } }),
    refetchInterval: (state) =>
      state.state.data && isLocalRunActive(state.state.data.run.status)
        ? 5000
        : false,
  });
  const grid = query.data;

  if (!grid) {
    return (
      <>
        {query.isError ? (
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
          <Skeleton className="h-24 rounded-2xl" />
        )}
        <div className={COLUMNS}>
          {query.isError ? <div /> : <GridSkeleton gridSize={gridSize} />}
          <div className="min-w-0 space-y-6">{aside}</div>
        </div>
      </>
    );
  }

  const keyword =
    grid.keywords[Math.min(keywordIndex, grid.keywords.length - 1)];
  if (!keyword) return null;
  const { run } = grid;
  const { summary } = keyword;
  const middle = (run.gridSize - 1) / 2;
  const at = picked ?? { row: middle, col: middle };
  const cell = keyword.cells.find(
    (entry) => entry.row === at.row && entry.col === at.col,
  );
  // Runs older than the stored source could only use DataForSEO.
  const source = run.source ?? "dataforseo";

  return (
    <>
      {isLocalRunActive(run.status) ? (
        <Section>
          <Progress
            label={intl.formatMessage({ id: "localSeo.run.inProgress" })}
            valueLabel="top"
            value={grid.summary.completed + grid.summary.failed}
            max={grid.summary.points}
            format={(done) =>
              intl.formatMessage(
                { id: "localSeo.history.progress" },
                { done, total: grid.summary.points },
              )
            }
          />
        </Section>
      ) : null}
      {run.error ? (
        <Alert tone="warning">
          <FormattedMessage id={pointErrorId(run.error, source)} />
        </Alert>
      ) : null}

      {grid.keywords.length > 1 ? (
        <Tabs
          value={keyword.keyword}
          onValueChange={(value) => {
            setKeywordIndex(
              grid.keywords.findIndex((entry) => entry.keyword === value),
            );
            setPicked(null);
          }}
        >
          <TabsList
            flush
            aria-label={intl.formatMessage({ id: "localSeo.setup.keywords" })}
          >
            {grid.keywords.map((entry) => (
              <TabsTrigger key={entry.keyword} value={entry.keyword}>
                {entry.keyword}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      <SummaryStats summary={summary} label={keyword.keyword} />

      <div className={COLUMNS}>
        <div className={COLUMN}>
          <Section
            className="order-1"
            title={intl.formatMessage({ id: "localSeo.heatmap.heading" })}
            description={
              <>
                {intl.formatDate(run.createdAt, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
                {" · "}
                <FormattedMessage id={SOURCE_IDS[source]} />
              </>
            }
          >
            <LocalRankHeatmap
              cells={keyword.cells}
              gridSize={run.gridSize}
              span={formatDistance(
                intl,
                localGridSpanKm(run.gridSize, run.spacingKm),
                unit,
              )}
              resultsMax={summary.resultsMax}
              selected={cell ?? null}
              onSelect={setPicked}
            />
            {summary.resultsMin != null && summary.resultsMax != null ? (
              <p className="mt-4 border-t border-border pt-4 text-[13px] text-pretty text-muted-foreground">
                <FormattedMessage
                  id={
                    summary.resultsMin === summary.resultsMax
                      ? "localSeo.run.depthSame"
                      : "localSeo.run.depthRange"
                  }
                  values={{ min: summary.resultsMin, max: summary.resultsMax }}
                />
              </p>
            ) : null}
          </Section>
          <LocalCompetitorList
            className="order-3"
            competitors={keyword.competitors}
            pointsSearched={summary.completed}
          />
        </div>
        <div className={COLUMN}>
          {cell ? (
            <LocalPointPanel
              className="order-2"
              cell={cell}
              run={run}
              source={source}
              unit={unit}
            />
          ) : null}
          <div className="order-4 min-w-0 space-y-6">{aside}</div>
        </div>
      </div>
    </>
  );
}

function SummaryStats({
  summary,
  label,
}: {
  summary: LocalGridSummary;
  label: string;
}) {
  const intl = useIntl();
  return (
    <StatStrip
      label={label}
      stats={[
        {
          label: intl.formatMessage({ id: "localSeo.stat.averageRank" }),
          value:
            summary.averageRank == null ? (
              "–"
            ) : (
              <FormattedNumber value={summary.averageRank} />
            ),
        },
        {
          label: intl.formatMessage({ id: "localSeo.stat.top3" }),
          value:
            summary.top3Percent == null
              ? "–"
              : intl.formatNumber(summary.top3Percent / 100, {
                  style: "percent",
                }),
        },
        {
          label: intl.formatMessage({ id: "localSeo.stat.found" }),
          value: (
            <FormattedMessage
              id="localSeo.stat.foundValue"
              values={{ found: summary.found, total: summary.completed }}
            />
          ),
        },
        {
          label: intl.formatMessage({ id: "localSeo.stat.failed" }),
          value: <FormattedNumber value={summary.failed} />,
        },
      ]}
    />
  );
}

function GridSkeleton({ gridSize }: { gridSize: number }) {
  return (
    <Section>
      <LocalGridGround gridSize={gridSize} span="">
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: gridSize * gridSize }, (_, index) => (
            <div key={index} className="aspect-square p-[8%]">
              <Skeleton className="size-full rounded-full" />
            </div>
          ))}
        </div>
      </LocalGridGround>
    </Section>
  );
}
