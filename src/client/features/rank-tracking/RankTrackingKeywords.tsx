import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { buildListClipboardText } from "@/client/lib/clipboard";
import { Badge } from "@/client/ui/badge";
import type { RankTrackingSearchActuals } from "@/server/features/rank-tracking/services/RankTrackingSearchActualsService";
import { getRankPositionMatrix } from "@/serverFunctions/rank-tracking";
import type {
  RankTrackingConfig,
  RankTrackingRow,
} from "@/types/schemas/rank-tracking";
import { FilterPanel } from "./RankTrackingFilters";
import {
  countMatrixRuns,
  RankTrackingHistoryMatrix,
} from "./RankTrackingHistoryMatrix";
import { RankTrackingSearchActualsNote } from "./RankTrackingSearchActualsNote";
import { RankTrackingTable } from "./RankTrackingTable";
import {
  exportRankTrackingCsv,
  exportRankTrackingToSheets,
  type RankTrackingGscExport,
} from "./RankTrackingTableParts";
import {
  RankRunProgress,
  RankTrackingTableToolbar,
} from "./RankTrackingTableToolbar";
import { applyFilters, countActiveFilters } from "./rankTrackingFiltering";
import { EMPTY_FILTERS, type Filters } from "./rankTrackingFilterTypes";
import { useMetricsRefresh } from "./useMetricsRefresh";
import type { useRankRunPolling } from "./useRankRunPolling";

function deviceVisibility(
  devices: RankTrackingConfig["devices"],
  activeDevice: "desktop" | "mobile",
): { showDesktop: boolean; showMobile: boolean } {
  if (devices === "both") {
    return {
      showDesktop: activeDevice === "desktop",
      showMobile: activeDevice === "mobile",
    };
  }
  return {
    showDesktop: devices !== "mobile",
    showMobile: devices !== "desktop",
  };
}

/** The tracked keywords: the latest check as a table, or every check by date. */
export function RankTrackingKeywords({
  config,
  projectId,
  rows,
  activeDevice,
  searchActuals,
  gsc,
  latestRun,
  isRunning,
  onCheckNow,
  checkBusy,
  checkDisabled,
}: {
  config: RankTrackingConfig;
  projectId: string;
  /** Undefined while the results load. */
  rows: RankTrackingRow[] | undefined;
  activeDevice: "desktop" | "mobile";
  searchActuals: RankTrackingSearchActuals | undefined;
  /** Null until the Search Console overlay resolves, or when it cannot. */
  gsc: RankTrackingGscExport | null;
  latestRun: ReturnType<typeof useRankRunPolling>;
  isRunning: boolean;
  onCheckNow: () => void;
  checkBusy: boolean;
  checkDisabled: boolean;
}) {
  const intl = useIntl();
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [viewMode, setViewMode] = useState<"table" | "history">("table");

  // Also feeds the History toggle: the matrix view only earns its tab once
  // there are two checks to compare.
  const { data: matrixCells, isLoading: matrixLoading } = useQuery({
    queryKey: ["rankPositionMatrix", projectId, config.id, activeDevice],
    queryFn: () =>
      getRankPositionMatrix({
        data: { projectId, configId: config.id, device: activeDevice },
      }),
  });
  const historyAvailable = countMatrixRuns(matrixCells ?? []) >= 2;
  // Fall back to the table if history disappears (e.g. device switch).
  const effectiveViewMode = historyAvailable ? viewMode : "table";

  const { refresh: refreshMetrics, isRefreshing: metricsRefreshing } =
    useMetricsRefresh(projectId, config.id);

  const { showDesktop, showMobile } = deviceVisibility(
    config.devices,
    activeDevice,
  );
  const filtered = useMemo(
    () => applyFilters(rows ?? [], filters),
    [rows, filters],
  );
  const activeFilterCount = countActiveFilters(filters);
  const defaultSortId = showDesktop ? "desktopPosition" : "mobilePosition";
  const hasData = filtered.length > 0;
  const clearFilters = () => setFilters(EMPTY_FILTERS);

  return (
    <Section
      flush
      title={
        <span className="flex items-center gap-2">
          <FormattedMessage id="rank.config.domainList.row.keywordsLabel" />
          {rows && (
            <Badge size="sm">
              {filtered.length === rows.length
                ? intl.formatNumber(rows.length)
                : intl.formatMessage(
                    { id: "rank.table.shownOfTotal" },
                    { shown: filtered.length, total: rows.length },
                  )}
            </Badge>
          )}
        </span>
      }
      actions={
        <RankTrackingTableToolbar
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters((c) => !c)}
          activeFilterCount={activeFilterCount}
          viewMode={effectiveViewMode}
          onViewModeChange={setViewMode}
          historyAvailable={historyAvailable}
          exportMenu={{
            onExport: () =>
              exportRankTrackingCsv({
                sorted: filtered,
                showDesktop,
                showMobile,
                domain: config.domain,
                gsc,
                intl,
              }),
            onExportToSheets: () =>
              exportRankTrackingToSheets(
                filtered,
                showDesktop,
                showMobile,
                gsc,
              ),
            onCopyKeywords: () => {
              void navigator.clipboard.writeText(
                buildListClipboardText(filtered.map((r) => r.keyword)),
              );
              toast.success(
                intl.formatMessage({
                  id: "rank.config.detail.keywordsCopiedToast",
                }),
              );
            },
            hasData,
          }}
          moreMenu={{
            onCheckNow,
            checkBusy,
            checkDisabled,
            onRefreshMetrics: refreshMetrics,
            metricsRefreshing,
            hasData,
          }}
        />
      }
    >
      {isRunning && latestRun ? <RankRunProgress run={latestRun} /> : null}
      {showFilters && (
        <FilterPanel
          filters={filters}
          setFilters={setFilters}
          activeFilterCount={activeFilterCount}
          onReset={clearFilters}
        />
      )}
      {effectiveViewMode === "history" ? (
        <RankTrackingHistoryMatrix
          cells={matrixCells ?? []}
          isLoading={matrixLoading}
          keywords={filtered.map((r) => ({
            trackingKeywordId: r.trackingKeywordId,
            keyword: r.keyword,
          }))}
        />
      ) : (
        <>
          <RankTrackingTable
            key={defaultSortId}
            rows={filtered}
            resultsLoading={!rows}
            showDesktop={showDesktop}
            showMobile={showMobile}
            defaultSortId={defaultSortId}
            domain={config.domain}
            configId={config.id}
            projectId={projectId}
            locationCode={config.locationCode}
            languageCode={config.languageCode}
            serpDepth={config.serpDepth}
            gsc={gsc}
            pageResetKey={JSON.stringify(filters)}
            onClearFilters={clearFilters}
          />
          {rows && (
            <RankTrackingSearchActualsNote
              actuals={searchActuals}
              projectId={projectId}
              domain={config.domain}
            />
          )}
        </>
      )}
    </Section>
  );
}
