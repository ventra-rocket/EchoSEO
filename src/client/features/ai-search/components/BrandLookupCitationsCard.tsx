import { useMemo, useState } from "react";
import { type SortingState } from "@tanstack/react-table";
import { Download, Sheet, SlidersHorizontal } from "lucide-react";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { useAppTable } from "@/client/components/table/AppDataTable";
import { TableExportMenu } from "@/client/components/table/TableBulkActionBar";
import { exportTableToSheets } from "@/client/lib/exportToSheets";
import {
  buildBrandLookupExport,
  downloadBrandLookupCsv,
} from "@/client/features/ai-search/components/brandLookupExport";
import { BrandLookupFilterPanel } from "@/client/features/ai-search/components/BrandLookupFilterPanel";
import {
  buildTopPagesColumns,
  TopPagesTable,
} from "@/client/features/ai-search/components/BrandLookupCitationTables";
import {
  buildTopQueriesColumns,
  TopQueriesTable,
} from "@/client/features/ai-search/components/BrandLookupQueriesTable";
import {
  formatPlatformLabel,
  PLATFORM_DOT_CLASS,
} from "@/client/features/ai-search/platformLabels";
import {
  filterQueries,
  filterTopPages,
} from "@/client/features/ai-search/brandLookupFiltering";
import { useBrandLookupFilters } from "@/client/features/ai-search/useBrandLookupFilters";
import type { CitationTab } from "@/client/features/ai-search/brandLookupFilterTypes";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";
import { Tabs, TabsList, TabsTrigger } from "@/client/ui/tabs";
import type { BrandLookupResult } from "@/types/schemas/ai-search";

const DEFAULT_PAGES_SORT: SortingState = [{ id: "capturedVolume", desc: true }];
const DEFAULT_QUERIES_SORT: SortingState = [
  { id: "aiSearchVolume", desc: true },
];

export function CitationTabsCard({
  result,
  projectId,
}: {
  result: BrandLookupResult;
  projectId: string;
}) {
  const intl = useIntl();
  const [activeTab, setActiveTab] = useState<CitationTab>("queries");
  const [pagesSort, setPagesSort] = useState<SortingState>(DEFAULT_PAGES_SORT);
  const [queriesSort, setQueriesSort] =
    useState<SortingState>(DEFAULT_QUERIES_SORT);
  const filters = useBrandLookupFilters();

  // The platform column only earns its place when a tab actually spans >1
  // platform; otherwise it repeats one value on every row.
  const queryPlatforms = [
    ...new Set(result.topQueries.map((query) => query.platform)),
  ];
  const pagePlatforms = [
    ...new Set(result.topPages.map((page) => page.platform)),
  ];
  const showQueryPlatform = queryPlatforms.length > 1;
  const showPagePlatform = pagePlatforms.length > 1;
  const targetDomain =
    result.detectedTargetType === "domain" ? result.resolvedTarget : null;

  const filteredPages = useMemo(
    () => filterTopPages(result.topPages, filters.pages.values),
    [result.topPages, filters.pages.values],
  );
  const filteredQueries = useMemo(
    () => filterQueries(result.topQueries, filters.queries.values),
    [result.topQueries, filters.queries.values],
  );

  const pagesColumns = useMemo(
    () =>
      buildTopPagesColumns({
        intl,
        showPlatform: showPagePlatform,
        targetDomain,
        projectId,
        brand: result.resolvedTarget,
      }),
    [intl, showPagePlatform, targetDomain, projectId, result.resolvedTarget],
  );
  const queriesColumns = useMemo(
    () =>
      buildTopQueriesColumns({
        intl,
        showPlatform: showQueryPlatform,
        projectId,
        brand: result.resolvedTarget,
      }),
    [intl, showQueryPlatform, projectId, result.resolvedTarget],
  );

  const pagesTable = useAppTable({
    data: filteredPages,
    columns: pagesColumns,
    state: { sorting: pagesSort },
    onSortingChange: setPagesSort,
    withSorting: true,
    // Stable identity (default is the array index): KeywordsCell holds
    // expanded state, which must follow the page when filtering/sorting
    // reorders rows, not stick to whatever row lands in the same slot.
    getRowId: (row) => `${row.platform}:${row.url}`,
  });
  const queriesTable = useAppTable({
    data: filteredQueries,
    columns: queriesColumns,
    state: { sorting: queriesSort },
    onSortingChange: setQueriesSort,
    withSorting: true,
  });

  // Not memoized: TanStack's `getSortedRowModel()` is internally cached, and
  // memoing on the table refs alone (which are stable across renders) would
  // serve stale data when sort or filters change.
  const exportTable = buildBrandLookupExport(
    activeTab,
    pagesTable.getSortedRowModel().rows.map((row) => row.original),
    queriesTable.getSortedRowModel().rows.map((row) => row.original),
  );

  const handleExportCsv = () => {
    downloadBrandLookupCsv(activeTab, result.resolvedTarget, exportTable);
  };

  const handleExportSheets = () => {
    void exportTableToSheets({
      headers: exportTable.headers,
      rows: exportTable.rows,
      feature: `brand_lookup_${activeTab}`,
    });
  };

  const currentFilterCount = filters[activeTab].activeFilterCount;
  const pagesActive = activeTab === "pages";

  // When the active tab's platform column is hidden, surface the lone platform
  // once here instead of repeating it on every row.
  const activePlatforms = pagesActive ? pagePlatforms : queryPlatforms;
  const captionPlatform =
    activePlatforms.length === 1 ? activePlatforms[0] : null;
  // The brand/domain the user searched is arbitrary user data, not prose, so
  // it is interpolated into the sentence as a value rather than translated —
  // formatMessage returns an array here because a value is a ReactNode.
  const captionBrand = (
    <strong className="font-medium text-foreground">
      {result.resolvedTarget}
    </strong>
  );

  return (
    <Section flush>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <Tabs
          variant="pill"
          value={activeTab}
          onValueChange={(next) =>
            setActiveTab(next === "pages" ? "pages" : "queries")
          }
        >
          <TabsList aria-label={intl.formatMessage({ id: "nav.brandLookup" })}>
            <TabsTrigger
              value="queries"
              badge={intl.formatNumber(filteredQueries.length)}
            >
              {intl.formatMessage({ id: "aiCitations.card.tab.queries" })}
            </TabsTrigger>
            <TabsTrigger
              value="pages"
              badge={intl.formatNumber(filteredPages.length)}
            >
              {intl.formatMessage({ id: "aiCitations.card.tab.pages" })}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            icon={<SlidersHorizontal />}
            aria-expanded={filters.showFilters}
            className={cn(filters.showFilters && "bg-muted text-foreground")}
            onClick={() => filters.setShowFilters((current) => !current)}
            title={intl.formatMessage({
              id: "aiCitations.card.filters.toggleTitle",
            })}
          >
            {intl.formatMessage({ id: "aiCitations.card.filters.label" })}
            {currentFilterCount > 0 ? (
              <Badge size="sm" tone="success" className="ml-2">
                {intl.formatNumber(currentFilterCount)}
              </Badge>
            ) : null}
          </Button>
          {exportTable.rows.length > 0 ? (
            <TableExportMenu
              buttonClassName="btn btn-ghost btn-sm gap-1"
              actions={[
                {
                  label: intl.formatMessage({ id: "common.sheets.export" }),
                  icon: <Sheet className="size-4" />,
                  onClick: handleExportSheets,
                },
                {
                  label: intl.formatMessage({
                    id: "aiCitations.card.export.csv",
                  }),
                  icon: <Download className="size-4" />,
                  onClick: handleExportCsv,
                },
              ]}
            />
          ) : null}
        </div>
      </div>

      {filters.showFilters ? (
        <BrandLookupFilterPanel activeTab={activeTab} filters={filters} />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 pt-4 pb-2 text-[13px] text-muted-foreground">
        <span>
          {intl.formatMessage(
            {
              id: pagesActive
                ? "aiCitations.card.caption.pages"
                : "aiCitations.card.caption.queries",
            },
            { brand: captionBrand },
          )}
        </span>
        {captionPlatform ? (
          <span className="inline-flex shrink-0 items-center gap-1.5">
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full",
                PLATFORM_DOT_CLASS[captionPlatform],
              )}
            />
            {formatPlatformLabel(captionPlatform)}
          </span>
        ) : null}
      </div>

      {activeTab === "pages" ? (
        <TopPagesTable table={pagesTable} />
      ) : (
        <TopQueriesTable table={queriesTable} />
      )}
    </Section>
  );
}
