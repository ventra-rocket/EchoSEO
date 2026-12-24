import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, FileJson, FileSpreadsheet, Sheet } from "lucide-react";
import { useIntl } from "react-intl";
import type { SortingState } from "@tanstack/react-table";
import {
  AppDataTable,
  useAppTable,
} from "@/client/components/table/AppDataTable";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { TablePagination } from "@/client/components/table/TablePagination";
import { extractPathname } from "@/client/features/audit/shared";
import { LighthouseAverages } from "@/client/features/audit/results/LighthouseAverages";
import { Button } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";
import { SkeletonList } from "@/client/ui/skeleton";
import type { AuditResultsData } from "@/client/features/audit/results/types";
import {
  countActiveFilters,
  EmptyTableMessage,
  PagesFilterBar,
  PerformanceFilterBar,
  TableFilterToggle,
} from "@/client/features/audit/results/AuditResultsTableFilters";
import {
  EMPTY_PAGES_FILTERS,
  EMPTY_PERFORMANCE_FILTERS,
  filterPerformanceRows,
  toAuditPagesQuery,
  type PageRow,
  type PagesFilters,
  type PerformanceFilters,
} from "@/client/features/audit/results/AuditResultsTableFilterLogic";
import { buildPagesColumns } from "@/client/features/audit/results/PagesTableColumns";
import { buildPerformanceColumns } from "@/client/features/audit/results/PerformanceTableColumns";
import { getAuditPages } from "@/serverFunctions/audit";

const AUDIT_PAGES_PAGE_SIZES = [50, 100, 250] as const;

export function PagesTable({
  projectId,
  auditId,
  totalPages,
}: {
  projectId: string;
  auditId: string;
  totalPages: number;
}) {
  const intl = useIntl();
  const [filters, setFilters] = useState<PagesFilters>(EMPTY_PAGES_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "statusCode", desc: true },
  ]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(AUDIT_PAGES_PAGE_SIZES[0]);
  // Typing in the search box should not fire a request per keystroke.
  const [debouncedText, setDebouncedText] = useState(filters.query);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedText(filters.query), 300);
    return () => clearTimeout(timer);
  }, [filters.query]);

  const query = toAuditPagesQuery(
    { ...filters, query: debouncedText },
    sorting,
  );
  const pagesQuery = useQuery({
    queryKey: ["audit-pages", projectId, auditId, query, page, pageSize],
    queryFn: () =>
      getAuditPages({ data: { projectId, auditId, ...query, page, pageSize } }),
    placeholderData: keepPreviousData,
  });
  const rows = pagesQuery.data?.rows ?? EMPTY_ROWS;
  const totalCount = pagesQuery.data?.totalCount ?? null;
  const activeFilterCount = countActiveFilters(filters, EMPTY_PAGES_FILTERS);
  const columns = useMemo(() => buildPagesColumns(intl), [intl]);
  const table = useAppTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: (updater) => {
      setSorting(updater);
      setPage(1);
    },
    manualSorting: true,
  });
  const updateFilters = (next: PagesFilters) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <div>
      <TableFilterToggle
        showFilters={showFilters}
        onToggle={() => setShowFilters((current) => !current)}
        activeFilterCount={activeFilterCount}
        resultCount={totalCount ?? totalPages}
        totalCount={totalPages}
      />
      {showFilters ? (
        <PagesFilterBar
          filters={filters}
          onChange={updateFilters}
          activeFilterCount={activeFilterCount}
          onReset={() => updateFilters(EMPTY_PAGES_FILTERS)}
        />
      ) : null}
      {pagesQuery.isError ? (
        <div className="p-5">
          <QueryErrorAlert
            message={intl.formatMessage({
              id: "audit.results.pagesTable.loadError",
            })}
            onRetry={() => void pagesQuery.refetch()}
            isRetrying={pagesQuery.isFetching}
          />
        </div>
      ) : pagesQuery.isPending ? (
        <div className="p-5">
          <SkeletonList rows={6} />
        </div>
      ) : (
        <AppDataTable
          table={table}
          className="table table-sm"
          wrapperClassName="overflow-x-auto px-2 py-1"
          empty={
            <EmptyTableMessage
              label={intl.formatMessage({
                id: "audit.results.pagesTable.emptyFiltered",
              })}
            />
          }
        />
      )}
      <TablePagination
        page={page}
        pageSize={pageSize}
        pageSizes={AUDIT_PAGES_PAGE_SIZES}
        totalCount={totalCount}
        hasNextPage={totalCount != null && page * pageSize < totalCount}
        isLoading={pagesQuery.isFetching}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next);
          setPage(1);
        }}
      />
    </div>
  );
}

const EMPTY_ROWS: PageRow[] = [];

export function PerformanceTable({
  auditId,
  projectId,
  lighthouse,
}: {
  auditId: string;
  projectId: string;
  lighthouse: AuditResultsData["lighthouse"];
}) {
  const intl = useIntl();
  const [filters, setFilters] = useState<PerformanceFilters>(
    EMPTY_PERFORMANCE_FILTERS,
  );
  const [showFilters, setShowFilters] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "performanceScore", desc: false },
  ]);
  const rows = useMemo(
    () =>
      lighthouse.map((result) => ({
        ...result,
        pagePath: result.pageUrl ? extractPathname(result.pageUrl) : null,
      })),
    [lighthouse],
  );
  const filteredRows = useMemo(
    () => filterPerformanceRows(rows, filters),
    [filters, rows],
  );
  const activeFilterCount = countActiveFilters(
    filters,
    EMPTY_PERFORMANCE_FILTERS,
  );
  const columns = useMemo(
    () => buildPerformanceColumns({ auditId, projectId, intl }),
    [auditId, projectId, intl],
  );
  const table = useAppTable({
    data: filteredRows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    withSorting: true,
  });

  return (
    <div>
      <LighthouseAverages lighthouse={lighthouse} />
      <TableFilterToggle
        showFilters={showFilters}
        onToggle={() => setShowFilters((current) => !current)}
        activeFilterCount={activeFilterCount}
        resultCount={filteredRows.length}
        totalCount={rows.length}
      />
      {showFilters ? (
        <PerformanceFilterBar
          filters={filters}
          onChange={setFilters}
          activeFilterCount={activeFilterCount}
          onReset={() => setFilters(EMPTY_PERFORMANCE_FILTERS)}
        />
      ) : null}
      <AppDataTable
        table={table}
        className="table table-sm"
        wrapperClassName="overflow-x-auto px-2 py-1"
        empty={
          <EmptyTableMessage
            label={intl.formatMessage({
              id: "audit.results.performanceTable.emptyFiltered",
            })}
          />
        }
      />
    </div>
  );
}

const EXPORT_FORMATS = [
  { id: "sheets", labelId: "audit.results.export.sheets", icon: <Sheet /> },
  { id: "csv", labelId: "audit.results.export.csv", icon: <FileSpreadsheet /> },
  { id: "json", labelId: "audit.results.export.json", icon: <FileJson /> },
] as const;

export function ExportDropdown({
  isExporting,
  onExport,
}: {
  isExporting: boolean;
  onExport: (format: (typeof EXPORT_FORMATS)[number]["id"]) => void;
}) {
  const intl = useIntl();
  const label = intl.formatMessage({ id: "audit.results.export.trigger" });
  return (
    <Menu
      align="end"
      aria-label={label}
      trigger={
        <Button
          variant="secondary"
          icon={<Download />}
          loading={isExporting}
          className="max-sm:self-start"
        >
          {label}
        </Button>
      }
      items={EXPORT_FORMATS.map((format) => ({
        id: format.id,
        label: intl.formatMessage({ id: format.labelId }),
        icon: format.icon,
      }))}
      onSelect={(item) => {
        const format = EXPORT_FORMATS.find((entry) => entry.id === item.id);
        if (format) onExport(format.id);
      }}
    />
  );
}
