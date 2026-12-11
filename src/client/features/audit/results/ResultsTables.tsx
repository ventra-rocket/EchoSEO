import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import type { SortingState } from "@tanstack/react-table";
import {
  AppDataTable,
  useAppTable,
} from "@/client/components/table/AppDataTable";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { TablePagination } from "@/client/components/table/TablePagination";
import { TableExportMenu } from "@/client/components/table/TableBulkActionBar";
import { extractPathname } from "@/client/features/audit/shared";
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
    <div className="space-y-3">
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
        <QueryErrorAlert
          message={intl.formatMessage({
            id: "audit.results.pagesTable.loadError",
          })}
          onRetry={() => void pagesQuery.refetch()}
          isRetrying={pagesQuery.isFetching}
        />
      ) : pagesQuery.isPending ? (
        <div className="flex justify-center py-8">
          <span className="loading loading-spinner" />
        </div>
      ) : (
        <AppDataTable
          table={table}
          className="table table-sm"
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
    <div className="space-y-3">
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

export function ExportDropdown({
  onExport,
}: {
  onExport: (format: "csv" | "json" | "sheets") => void;
}) {
  const intl = useIntl();
  return (
    <TableExportMenu
      label={intl.formatMessage({ id: "audit.results.export.trigger" })}
      buttonClassName="btn btn-sm btn-ghost gap-1"
      menuClassName="dropdown-content z-10 menu p-2 shadow-lg bg-base-100 border border-base-300 rounded-box w-52"
      actions={[
        {
          label: intl.formatMessage({ id: "audit.results.export.sheets" }),
          onClick: () => onExport("sheets"),
        },
        {
          label: intl.formatMessage({ id: "audit.results.export.csv" }),
          onClick: () => onExport("csv"),
        },
        {
          label: intl.formatMessage({ id: "audit.results.export.json" }),
          onClick: () => onExport("json"),
        },
      ]}
    />
  );
}
