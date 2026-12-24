import { useCallback, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { DomainKeywordsPagination } from "@/client/features/domain/components/DomainKeywordsPagination";
import { DataforseoKeyMissingState } from "@/client/features/access-gate/DataforseoKeyMissingState";
import { DomainFilterPanel } from "@/client/features/domain/components/DomainFilterPanel";
import { DomainPagesTable } from "@/client/features/domain/components/DomainPagesTable";
import { DomainTableTabSurface } from "@/client/features/domain/components/DomainTableTabSurface";
import { useDomainExportActions } from "@/client/features/domain/components/useDomainExportActions";
import {
  PAGE_FILTER_FIELDS,
  buildPagesClearSearchUpdate,
  buildPagesSearchUpdate,
  countPageFilterConditions,
} from "@/client/features/domain/domainFilterUtils";
import {
  debugDomain,
  useDomainRenderDebug,
} from "@/client/features/domain/domainDebug";
import { useDomainPagesQuery } from "@/client/features/domain/hooks/useDomainPagesQuery";
import { useDomainPageFilterPreferences } from "@/client/features/domain/useDomainFilterPreferences";
import {
  type DomainSortMode,
  type PageRow,
  type PagesFilterValues,
} from "@/client/features/domain/types";
import { pagesToTable } from "@/client/features/domain/utils";
import type { DomainOverviewRouteState } from "@/client/features/domain/domainRouteState";
import {
  MAX_DATAFORSEO_FILTER_CONDITIONS,
  type DomainSearchParams,
} from "@/types/schemas/domain";

type SearchUpdate = Partial<DomainSearchParams>;

const EMPTY_PAGES_ROWS: PageRow[] = [];
const PAGE_TEXT_FILTERS = [
  {
    key: "include",
    labelId: "domainTables.pages.filter.includeLabel",
    placeholderId: "domainTables.pages.filter.includePlaceholder",
  },
  {
    key: "exclude",
    labelId: "domainTables.pages.filter.excludeLabel",
    placeholderId: "domainTables.pages.filter.excludePlaceholder",
  },
] as const;
const PAGE_RANGE_FILTERS = [
  {
    titleId: "domainTables.pages.filter.trafficTitle",
    minKey: "minTraffic",
    maxKey: "maxTraffic",
  },
  {
    titleId: "domainTables.pages.filter.keywordsTitle",
    minKey: "minVol",
    maxKey: "maxVol",
  },
] as const;

type Props = {
  projectId: string;
  domain: string;
  languageCode: string;
  routeState: DomainOverviewRouteState;
  setSearchParams: (updates: SearchUpdate) => void;
  onSortClick: (sort: DomainSortMode) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  /** No DataForSEO key: this tab's query never fires, so it must not render an
   * empty table as a measured zero. */
  seoKeyMissing: boolean;
};

export function PagesTab({
  projectId,
  domain,
  languageCode,
  routeState,
  setSearchParams,
  onSortClick,
  onPageChange,
  onPageSizeChange,
  seoKeyMissing,
}: Props) {
  const intl = useIntl();
  const [showFilters, setShowFilters] = useState(false);
  const filterPreferences = useDomainPageFilterPreferences(
    `${projectId}:${domain}`,
  );
  const {
    filters: preferredFilters,
    save: savePreferredFilters,
    clear: clearPreferredFilters,
  } = filterPreferences;
  const appliedPagesFilters = useMemo(
    () =>
      routeState.hasAppliedPageFilters
        ? routeState.appliedPageFilters
        : preferredFilters,
    [
      preferredFilters,
      routeState.appliedPageFilters,
      routeState.hasAppliedPageFilters,
    ],
  );

  const query = useDomainPagesQuery({
    projectId,
    domain,
    includeSubdomains: routeState.subdomains,
    locationCode: routeState.locationCode,
    languageCode,
    page: routeState.page,
    pageSize: routeState.pageSize,
    sortMode: routeState.sort,
    sortOrder: routeState.order,
    appliedFilters: appliedPagesFilters,
    enabled: Boolean(domain),
  });

  const rows = query.data?.pages ?? EMPTY_PAGES_ROWS;
  const totalCount = query.data?.totalCount ?? null;
  const hasNextPage = query.data?.hasMore ?? false;
  const isLoading = query.isFetching;
  const showTableLoading = isLoading && (showFilters || rows.length === 0);
  useDomainRenderDebug("PagesTab", {
    showFilters,
    isLoading,
    isPending: query.isPending,
    rows: rows.length,
    totalCount,
    activeTab: routeState.tab,
    page: routeState.page,
    sort: routeState.sort,
    order: routeState.order,
  });

  const applyFilters = useCallback(
    (values: PagesFilterValues) => {
      if (countPageFilterConditions(values) > MAX_DATAFORSEO_FILTER_CONDITIONS)
        return;
      const update = buildPagesSearchUpdate(values);
      debugDomain("PagesTab:apply-filters", { values, update });
      savePreferredFilters(values);
      setSearchParams(update);
    },
    [savePreferredFilters, setSearchParams],
  );

  const resetFilters = useCallback(() => {
    const update = buildPagesClearSearchUpdate();
    debugDomain("PagesTab:reset-filters", { update });
    clearPreferredFilters();
    setSearchParams(update);
  }, [clearPreferredFilters, setSearchParams]);

  const activeFilterCount = useMemo(
    () =>
      PAGE_FILTER_FIELDS.filter((k) => appliedPagesFilters[k].trim() !== "")
        .length,
    [appliedPagesFilters],
  );

  const exportTable = useMemo(() => pagesToTable(rows), [rows]);

  const exportActions = useDomainExportActions({
    fileStem: `${domain}-pages`,
    rows,
    table: exportTable,
  });

  // After every hook, so the branch cannot change the hook order: with no key the
  // pages query never fired, and the toolbar's "0 pages" plus an empty table read
  // as a measured result.
  if (seoKeyMissing) {
    return (
      <div className="p-5">
        <DataforseoKeyMissingState />
      </div>
    );
  }

  return (
    <>
      <DomainTableTabSurface
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters((prev) => !prev)}
        activeFilterCount={activeFilterCount}
        resultSummary={intl.formatMessage(
          { id: "domainTables.pages.resultCount" },
          { count: totalCount ?? rows.length },
        )}
        isLoading={isLoading}
        showTableLoading={showTableLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        exportActions={exportActions}
        filterPanel={
          showFilters ? (
            <DomainFilterPanel
              debugName="PagesFilterPanel"
              activeFilterCount={activeFilterCount}
              appliedFilters={appliedPagesFilters}
              fields={PAGE_FILTER_FIELDS}
              textFields={PAGE_TEXT_FILTERS}
              rangeFields={PAGE_RANGE_FILTERS}
              countConditions={countPageFilterConditions}
              onApply={applyFilters}
              onClear={resetFilters}
            />
          ) : null
        }
        pagination={
          <DomainKeywordsPagination
            page={routeState.page}
            pageSize={routeState.pageSize}
            totalCount={totalCount}
            hasNextPage={hasNextPage}
            isLoading={isLoading}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        }
      >
        <DomainPagesTable
          domain={domain}
          rows={rows}
          sortMode={routeState.sort}
          currentSortOrder={routeState.order}
          onSortClick={onSortClick}
        />
      </DomainTableTabSurface>
    </>
  );
}
