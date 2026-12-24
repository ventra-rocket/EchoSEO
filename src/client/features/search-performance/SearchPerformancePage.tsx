import { useEffect, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Download, Sheet, SlidersHorizontal } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { TableExportMenu } from "@/client/components/table/TableBulkActionBar";
import { Page } from "@/client/components/Page";
import { TablePagination } from "@/client/components/table/TablePagination";
import { SearchConsoleConnectionCard } from "@/client/features/gsc/SearchConsoleConnectionCard";
import { SearchPerformanceLoadingState } from "@/client/features/search-performance/SearchPerformanceLoadingState";
import { DimensionTable } from "@/client/features/search-performance/SearchPerformanceParts";
import {
  DEFAULT_FILTER_INPUT,
  reportQueryOptions,
  strikingQueryOptions,
  tableQueryOptions,
  type FilterInput,
} from "@/client/features/search-performance/searchPerformanceQueries";
import { SearchDropsPanel } from "@/client/features/search-performance/SearchDropsPanel";
import {
  SearchPerformanceTabs,
  type Tab,
} from "@/client/features/search-performance/SearchPerformanceTabs";
import { SearchTrend } from "@/client/features/search-performance/SearchTrend";
import { StrikingDistancePanel } from "@/client/features/search-performance/StrikingDistancePanel";
import { SearchPerformanceSelects } from "@/client/features/search-performance/SearchPerformanceSelects";
import {
  SearchPerformanceTextFilters,
  type TextFilters,
} from "@/client/features/search-performance/SearchPerformanceTextFilters";
import {
  exportDimensionRows,
  exportStriking,
  type ExportTarget,
} from "@/client/features/search-performance/searchPerformanceExport";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Spinner } from "@/client/ui/spinner";
import { exportSearchPerformanceTable } from "@/serverFunctions/searchPerformance";
import {
  DEFAULT_POSITION_RANGE,
  SEARCH_PERFORMANCE_DEFAULT_PAGE_SIZE,
  SEARCH_PERFORMANCE_PAGE_SIZES,
  searchSupportsPosition,
  searchSupportsQueries,
  type SearchPerformanceTableDimension,
} from "@/types/schemas/search-performance";

export function SearchPerformancePage({
  projectId,
  initialTab,
}: {
  projectId: string;
  initialTab: Tab;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [filterInput, setFilterInput] =
    useState<FilterInput>(DEFAULT_FILTER_INPUT);
  const [positionRange, setPositionRange] = useState(DEFAULT_POSITION_RANGE);
  const [showTextFilters, setShowTextFilters] = useState(false);
  const [selectedTab, setSelectedTab] = useState(initialTab);
  const [dropsDimension, setDropsDimension] =
    useState<SearchPerformanceTableDimension>("page");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(
    SEARCH_PERFORMANCE_DEFAULT_PAGE_SIZE,
  );

  const hasQueries = searchSupportsQueries(
    filterInput.searchType,
    filterInput.scope,
  );
  const showPosition = searchSupportsPosition(
    filterInput.searchType,
    filterInput.scope,
  );
  const tab: Tab =
    hasQueries || selectedTab === "drops" ? selectedTab : "pages";
  const textFilterCount =
    Number(Boolean(filterInput.pageFilter)) +
    Number(Boolean(filterInput.queryFilter));

  // Any filter change restarts the table at page 1.
  const updateFilters = (update: Partial<FilterInput>) => {
    setPage(1);
    setFilterInput((current) => ({ ...current, ...update }));
  };
  const applyTextFilters = (filters: TextFilters) =>
    updateFilters({
      pageFilter: filters.pageFilter,
      queryFilter: filters.queryFilter,
      // Google can't combine the brand split with a query filter.
      ...(filters.queryFilter ? { brand: undefined } : {}),
    });

  const reportQuery = useQuery({
    ...reportQueryOptions(projectId, filterInput),
    placeholderData: keepPreviousData,
  });
  const report = reportQuery.data;

  const strikingQuery = useQuery({
    ...strikingQueryOptions(projectId, positionRange, filterInput),
    enabled: hasQueries,
    placeholderData: keepPreviousData,
  });
  const striking = strikingQuery.data?.connected ? strikingQuery.data : null;

  const isTableTab = tab === "queries" || tab === "pages";
  const dimension = tab === "pages" ? "page" : "query";
  const tableQuery = useQuery({
    ...tableQueryOptions(projectId, dimension, page, pageSize, filterInput),
    enabled: report?.connected === true && isTableTab,
    placeholderData: keepPreviousData,
  });
  const tableData = tableQuery.data;
  const tableRows = tableData?.connected ? tableData.rows : [];
  const hasNextPage = tableData?.connected ? tableData.hasNextPage : false;
  const totalCount = tableData?.connected ? tableData.totalCount : null;

  // Warm the Queries tab (first page) as soon as the report connects so the tab
  // opens instantly instead of showing a spinner. Free first-party GSC data.
  useEffect(() => {
    if (report?.connected !== true || !hasQueries) return;
    void queryClient.prefetchQuery(
      tableQueryOptions(
        projectId,
        "query",
        1,
        SEARCH_PERFORMANCE_DEFAULT_PAGE_SIZE,
        filterInput,
      ),
    );
  }, [report?.connected, hasQueries, projectId, filterInput, queryClient]);

  const handleExport = async (target: ExportTarget) => {
    if (!report?.connected) return;
    try {
      if (tab === "striking") {
        if (striking) exportStriking(striking, target);
        return;
      }
      const data = await exportSearchPerformanceTable({
        data: { projectId, dimension, ...filterInput },
      });
      exportDimensionRows(
        dimension,
        data.rows,
        report.range,
        target,
        showPosition,
      );
    } catch (error) {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "searchPerf.export.failed" }),
        ),
      );
    }
  };

  const selectTab = (next: Tab) => {
    setPage(1);
    setSelectedTab(next);
  };

  return (
    <Page
      title={intl.formatMessage({ id: "searchPerf.title" })}
      description={intl.formatMessage({ id: "searchPerf.subtitle" })}
    >
      {reportQuery.isPending ? (
        <SearchPerformanceLoadingState />
      ) : reportQuery.isError ? (
        <Alert tone="danger">
          {getLocalizedErrorMessage(
            intl,
            reportQuery.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
        </Alert>
      ) : !report?.connected ? (
        report?.apiDisabled ? (
          <Alert tone="warning" className="max-w-2xl">
            <FormattedMessage id="searchPerf.apiDisabled" />
          </Alert>
        ) : (
          <div className="max-w-2xl space-y-4">
            <p className="text-sm text-muted-foreground">
              <FormattedMessage id="searchPerf.strikingDistanceIntro" />
            </p>
            <SearchConsoleConnectionCard projectId={projectId} />
          </div>
        )
      ) : (
        <>
          <SearchTrend report={report} showPosition={showPosition} />
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <SearchPerformanceTabs
                tab={tab}
                hasQueries={hasQueries}
                striking={striking}
                onSelect={selectTab}
              />
              {tab === "drops" ? null : (
                <TableExportMenu
                  actions={[
                    {
                      label: intl.formatMessage({
                        id: "searchPerf.export.toSheets",
                      }),
                      icon: <Sheet />,
                      onClick: () => void handleExport("sheets"),
                    },
                    {
                      label: intl.formatMessage({
                        id: "searchPerf.export.downloadCsv",
                      }),
                      icon: <Download />,
                      onClick: () => void handleExport("csv"),
                    },
                  ]}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
              <Button
                variant={showTextFilters ? "secondary" : "ghost"}
                icon={<SlidersHorizontal />}
                aria-expanded={showTextFilters}
                aria-controls="search-performance-filters"
                onClick={() => setShowTextFilters((current) => !current)}
              >
                <span className="inline-flex items-center gap-1.5">
                  <FormattedMessage id="searchPerf.textFilter.toggle" />
                  {textFilterCount > 0 ? (
                    <Badge tone="success" size="sm" shape="pill">
                      {intl.formatNumber(textFilterCount)}
                    </Badge>
                  ) : null}
                </span>
              </Button>
              {reportQuery.isFetching ? (
                <Spinner className="text-muted-foreground" />
              ) : null}
              <SearchPerformanceSelects
                filters={filterInput}
                report={report}
                onChange={updateFilters}
              />
            </div>
            {filterInput.scope === "generativeAi" ? (
              <p className="px-4 py-2 text-sm text-muted-foreground">
                <FormattedMessage id="searchPerf.scope.generativeAi.notice" />
              </p>
            ) : null}
            {showTextFilters ? (
              <SearchPerformanceTextFilters
                // Remount when the applied filters change so the draft
                // restarts from them.
                key={`${JSON.stringify(filterInput.pageFilter)}|${JSON.stringify(filterInput.queryFilter)}|${filterInput.scope}`}
                value={filterInput}
                showQuery={hasQueries}
                onApply={applyTextFilters}
              />
            ) : null}

            {tab === "striking" ? (
              <StrikingDistancePanel
                projectId={projectId}
                query={strikingQuery}
                range={positionRange}
                onRangeChange={setPositionRange}
              />
            ) : tab === "drops" ? (
              <SearchDropsPanel
                projectId={projectId}
                filters={filterInput}
                hasQueries={hasQueries}
                dimension={hasQueries ? dropsDimension : "page"}
                onDimensionChange={setDropsDimension}
                onShowQueries={(pageUrl) => {
                  setDropsDimension("query");
                  updateFilters({
                    pageFilter: { operator: "equals", expression: pageUrl },
                  });
                }}
              />
            ) : tableQuery.isPending ? (
              <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
                <Spinner label="" />
                <FormattedMessage id="searchPerf.tableLoading" />
              </div>
            ) : tableQuery.isError ? (
              <div className="p-4">
                <Alert tone="danger">
                  {getLocalizedErrorMessage(
                    intl,
                    tableQuery.error,
                    intl.formatMessage({ id: "common.error.default" }),
                  )}
                </Alert>
              </div>
            ) : (
              <>
                <div className="p-4">
                  <DimensionTable
                    rows={tableRows}
                    showPosition={showPosition}
                    keyLabel={intl.formatMessage({
                      id:
                        tab === "queries"
                          ? "searchPerf.metric.query"
                          : "searchPerf.metric.page",
                    })}
                  />
                </div>
                <TablePagination
                  page={page}
                  pageSize={pageSize}
                  pageSizes={SEARCH_PERFORMANCE_PAGE_SIZES}
                  totalCount={totalCount}
                  hasNextPage={hasNextPage}
                  isLoading={tableQuery.isFetching}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPage(1);
                    setPageSize(nextSize);
                  }}
                />
              </>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
