import { useState, type ReactNode } from "react";
import type { MessageId } from "@/client/i18n/messages";
import { useQuery } from "@tanstack/react-query";
import { FormattedMessage, FormattedNumber, useIntl } from "react-intl";
import { getLocalRunGrid } from "@/serverFunctions/local-seo";
import type { LocalGridCell } from "@/server/features/local-seo/localRunGrid";
import {
  isLocalRunActive,
  localPointOffsetKm,
  type LocalDistanceUnit,
} from "@/shared/local-seo";
import { LocalCompetitorList } from "./LocalCompetitorList";
import { LocalRankHeatmap } from "./LocalRankHeatmap";
import {
  formatArea,
  formatDistance,
  pointErrorIdFor,
  POINT_ERROR_IDS,
} from "./localSeoLabels";

function Stat({
  labelId,
  children,
}: {
  labelId: MessageId;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg bg-base-200/60 px-3 py-2">
      <div className="text-xs text-base-content/60">
        <FormattedMessage id={labelId} />
      </div>
      <div className="text-lg font-semibold">{children}</div>
    </div>
  );
}

export function LocalRunView({
  projectId,
  trackerId,
  runId,
  unit,
}: {
  projectId: string;
  trackerId: string;
  runId: string;
  unit: LocalDistanceUnit;
}) {
  const intl = useIntl();
  const [keywordIndex, setKeywordIndex] = useState(0);
  const [selected, setSelected] = useState<LocalGridCell | null>(null);
  const { data: grid, isPending } = useQuery({
    queryKey: ["localRunGrid", projectId, trackerId, runId],
    queryFn: () => getLocalRunGrid({ data: { projectId, trackerId, runId } }),
    refetchInterval: (query) =>
      query.state.data && isLocalRunActive(query.state.data.run.status)
        ? 5000
        : false,
  });

  if (isPending || !grid) {
    return (
      <div className="flex justify-center py-12">
        <span className="loading loading-spinner" />
      </div>
    );
  }

  const keyword =
    grid.keywords[Math.min(keywordIndex, grid.keywords.length - 1)];
  if (!keyword) return null;
  const { run } = grid;
  const summary = keyword.summary;
  const selectedCell = selected
    ? keyword.cells.find(
        (cell) => cell.row === selected.row && cell.col === selected.col,
      )
    : null;
  const runErrorId = run.error ? pointErrorIdFor(run.error) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="text-xs text-base-content/60">
        {formatArea(intl, run, unit)}
        {" · "}
        <FormattedMessage
          id="localSeo.run.center"
          values={{ lat: run.latitude, lng: run.longitude }}
        />
      </div>
      {runErrorId && (
        <div role="alert" className="alert alert-warning py-2 text-sm">
          <FormattedMessage id={runErrorId} />
        </div>
      )}

      {grid.keywords.length > 1 && (
        <div role="tablist" className="tabs tabs-boxed w-fit flex-wrap">
          {grid.keywords.map((entry, index) => (
            <button
              key={entry.keyword}
              type="button"
              role="tab"
              aria-selected={entry.keyword === keyword.keyword}
              className={`tab ${entry.keyword === keyword.keyword ? "tab-active" : ""}`}
              onClick={() => {
                setKeywordIndex(index);
                setSelected(null);
              }}
            >
              {entry.keyword}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat labelId="localSeo.stat.averageRank">
          {summary.averageRank == null ? (
            "–"
          ) : (
            <FormattedNumber value={summary.averageRank} />
          )}
        </Stat>
        <Stat labelId="localSeo.stat.top3">
          {summary.top3Percent == null ? "–" : `${summary.top3Percent}%`}
        </Stat>
        <Stat labelId="localSeo.stat.found">
          <FormattedMessage
            id="localSeo.stat.foundValue"
            values={{ found: summary.found, total: summary.completed }}
          />
        </Stat>
        <Stat labelId="localSeo.stat.failed">{summary.failed}</Stat>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <LocalRankHeatmap
          cells={keyword.cells}
          gridSize={run.gridSize}
          selected={selectedCell ?? null}
          onSelect={setSelected}
        />
        <div
          className="rounded-lg border border-base-300 p-3 text-sm"
          aria-live="polite"
        >
          {selectedCell ? (
            <CellDetail cell={selectedCell} run={run} unit={unit} />
          ) : (
            <p className="text-base-content/60">
              <FormattedMessage id="localSeo.cell.pickHint" />
            </p>
          )}
        </div>
      </div>

      <LocalCompetitorList competitors={keyword.competitors} />
    </div>
  );
}

function CellDetail({
  cell,
  run,
  unit,
}: {
  cell: LocalGridCell;
  run: { latitude: number; longitude: number };
  unit: LocalDistanceUnit;
}) {
  const intl = useIntl();
  const offset = localPointOffsetKm(run, cell);
  const vertical = formatDistance(intl, Math.abs(offset.north), unit);
  const horizontal = formatDistance(intl, Math.abs(offset.east), unit);
  return (
    <div className="flex flex-col gap-2">
      <div className="font-medium">
        {cell.status === "completed" ? (
          cell.rank == null ? (
            <FormattedMessage
              id="localSeo.cell.notFoundDetail"
              values={{ count: cell.resultsCount ?? 0 }}
            />
          ) : (
            <FormattedMessage
              id="localSeo.cell.rank"
              values={{ rank: cell.rank }}
            />
          )
        ) : cell.status === "failed" ? (
          <FormattedMessage
            id={POINT_ERROR_IDS[cell.error ?? "provider_error"]}
          />
        ) : (
          <FormattedMessage id="localSeo.cell.pending" />
        )}
      </div>
      <div className="text-xs text-base-content/60">
        <FormattedMessage
          id="localSeo.cell.offset"
          values={{
            vertical,
            horizontal,
            ns: intl.formatMessage({
              id:
                offset.north >= 0 ? "localSeo.dir.north" : "localSeo.dir.south",
            }),
            ew: intl.formatMessage({
              id: offset.east >= 0 ? "localSeo.dir.east" : "localSeo.dir.west",
            }),
          }}
        />
        {" · "}
        <span className="font-mono">
          {cell.latitude}, {cell.longitude}
        </span>
      </div>
      {cell.topListings.length > 0 && (
        <ol className="flex flex-col gap-1">
          {cell.topListings.map((listing, index) => (
            <li key={`${listing.title}-${index}`} className="flex gap-2">
              <span className="w-8 shrink-0 text-right text-base-content/60">
                {listing.sponsored ? (
                  <span className="badge badge-ghost badge-xs">
                    <FormattedMessage id="localSeo.listing.sponsored" />
                  </span>
                ) : (
                  `#${listing.rank}`
                )}
              </span>
              <span className="truncate">{listing.title}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
