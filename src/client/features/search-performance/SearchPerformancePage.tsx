import { useEffect, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Download, Loader2, Sheet, SlidersHorizontal } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { TableExportMenu } from "@/client/components/table/TableBulkActionBar";
import { TablePagination } from "@/client/components/table/TablePagination";
import { SearchConsoleConnectionCard } from "@/client/features/gsc/SearchConsoleConnectionCard";
import { SearchPerformanceLoadingState } from "@/client/features/search-performance/SearchPerformanceLoadingState";
import {
  DimensionTable,
  TabButton,
  TotalsCards,
  type Tab,
} from "@/client/features/search-performance/SearchPerformanceParts";
import {
  DEFAULT_FILTER_INPUT,
  strikingQueryOptions,
  tableQueryOptions,
  type FilterInput,
} from "@/client/features/search-performance/searchPerformanceQueries";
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
import {
  exportSearchPerformanceTable,
  getSearchPerformanceReport,
} from "@/serverFunctions/searchPerformance";
import {
  DEFAULT_POSITION_RANGE,
  SEARCH_PERFORMANCE_DEFAULT_PAGE_SIZE,
  SEARCH_PERFORMANCE_PAGE_SIZES,
  searchSupportsPosition,
  searchSupportsQueries,
} from "@/types/schemas/search-performance";

export function SearchPerformancePage({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [filterInput, setFilterInput] =
    useState<FilterInput>(DEFAULT_FILTER_INPUT);
  const [positionRange, setPositionRange] = useState(DEFAULT_POSITION_RANGE);
  const [showTextFilters, setShowTextFilters] = useState(false);
  const [selectedTab, setSelectedTab] = useState<Tab>("striking");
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
  const tab: Tab = hasQueries ? selectedTab : "pages";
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
    queryKey: ["searchPerformance", projectId, filterInput],
    queryFn: () =>
      getSearchPerformanceReport({ data: { projectId, ...filterInput } }),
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
    <div className="px-4 py-4 pb-24 overflow-auto md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">
            <FormattedMessage id="searchPerf.title" />
          </h1>
          <p className="text-sm text-base-content/70">
            <FormattedMessage id="searchPerf.subtitle" />
          </p>
        </div>

        {reportQuery.isPending ? (
          <SearchPerformanceLoadingState />
        ) : reportQuery.isError ? (
          <div className="alert alert-error">
            <span className="text-sm">
              {getLocalizedErrorMessage(
                intl,
                reportQuery.error,
                intl.formatMessage({ id: "common.error.default" }),
              )}
            </span>
          </div>
        ) : !report?.connected ? (
          report?.apiDisabled ? (
            <div role="alert" className="alert alert-warning max-w-2xl">
              <span className="text-sm">
                <FormattedMessage id="searchPerf.apiDisabled" />
              </span>
            </div>
          ) : (
            <div className="max-w-2xl space-y-4">
              <p className="text-sm text-base-content/70">
                <FormattedMessage id="searchPerf.strikingDistanceIntro" />
              </p>
              <SearchConsoleConnectionCard projectId={projectId} />
            </div>
          )
        ) : (
          <>
            <TotalsCards report={report} showPosition={showPosition} />
            <div className="overflow-hidden rounded-xl border border-base-300 bg-base-100">
              <div className="flex flex-col gap-3 border-b border-base-300 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div role="tablist" className="tabs tabs-box w-fit">
                  {hasQueries ? (
                    <>
                      <TabButton
                        active={tab === "striking"}
                        onClick={() => selectTab("striking")}
                        label={
                          striking
                            ? intl.formatMessage(
                                { id: "searchPerf.tab.striking" },
                                {
                                  count: `${striking.rows.length}${striking.hasMore ? "+" : ""}`,
                                },
                              )
                            : intl.formatMessage({
                                id: "searchPerf.tab.strikingNoCount",
                              })
                        }
                      />
                      <TabButton
                        active={tab === "queries"}
                        onClick={() => selectTab("queries")}
                        label={intl.formatMessage({
                          id: "searchPerf.tab.queries",
                        })}
                      />
                    </>
                  ) : null}
                  <TabButton
                    active={tab === "pages"}
                    onClick={() => selectTab("pages")}
                    label={intl.formatMessage({ id: "searchPerf.tab.pages" })}
                  />
                </div>
                <TableExportMenu
                  buttonClassName="btn btn-ghost btn-sm gap-1"
                  actions={[
                    {
                      label: intl.formatMessage({
                        id: "searchPerf.export.toSheets",
                      }),
                      icon: <Sheet className="size-4" />,
                      onClick: () => void handleExport("sheets"),
                    },
                    {
                      label: intl.formatMessage({
                        id: "searchPerf.export.downloadCsv",
                      }),
                      icon: <Download className="size-4" />,
                      onClick: () => void handleExport("csv"),
                    },
                  ]}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 border-b border-base-300 px-4 py-2">
                <button
                  type="button"
                  className={`btn btn-ghost btn-sm gap-1.5 ${showTextFilters ? "btn-active" : ""}`}
                  aria-expanded={showTextFilters}
                  aria-controls="search-performance-filters"
                  onClick={() => setShowTextFilters((current) => !current)}
                >
                  <SlidersHorizontal className="size-3.5" />
                  <FormattedMessage id="searchPerf.textFilter.toggle" />
                  {textFilterCount > 0 ? (
                    <span className="badge badge-xs badge-primary border-0 text-primary-content">
                      {intl.formatNumber(textFilterCount)}
                    </span>
                  ) : null}
                </button>
                {reportQuery.isFetching ? (
                  <Loader2 className="size-4 animate-spin text-base-content/40" />
                ) : null}
                <SearchPerformanceSelects
                  filters={filterInput}
                  report={report}
                  onChange={updateFilters}
                />
              </div>
              {filterInput.scope === "generativeAi" ? (
                <p className="px-4 py-2 text-sm text-base-content/70">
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
              ) : tableQuery.isPending ? (
                <div className="flex items-center gap-2 p-8 text-sm text-base-content/60">
                  <Loader2 className="size-4 animate-spin" />
                  <FormattedMessage id="searchPerf.tableLoading" />
                </div>
              ) : tableQuery.isError ? (
                <div className="p-4">
                  <div className="alert alert-error">
                    <span className="text-sm">
                      {getLocalizedErrorMessage(
                        intl,
                        tableQuery.error,
                        intl.formatMessage({ id: "common.error.default" }),
                      )}
                    </span>
                  </div>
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
      </div>
    </div>
  );
}
