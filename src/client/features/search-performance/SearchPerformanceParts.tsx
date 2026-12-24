import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Loader2, Save } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import {
  AppDataTable,
  useAppTable,
  useSelectionAnchor,
} from "@/client/components/table/AppDataTable";
import {
  TableBulkActionBar,
  TableBulkActionButton,
} from "@/client/components/table/TableBulkActionBar";
import { TablePagination } from "@/client/components/table/TablePagination";
import {
  buildDimensionColumns,
  buildStrikingColumns,
  type SearchPerformanceTableRow,
  type StrikingReport,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import { buildListClipboardText } from "@/client/lib/clipboard";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import { SEARCH_PERFORMANCE_PAGE_SIZES } from "@/types/schemas/search-performance";
import { saveKeywords } from "@/serverFunctions/keywords";
import { TrackRankingsMenu } from "@/client/features/search-performance/TrackRankingsMenu";

export function DimensionTable({
  rows,
  keyLabel,
  showPosition,
}: {
  rows: SearchPerformanceTableRow[];
  keyLabel: string;
  showPosition: boolean;
}) {
  const intl = useIntl();
  const columns = useMemo(
    () => buildDimensionColumns(intl, keyLabel, showPosition),
    [intl, keyLabel, showPosition],
  );
  const table = useAppTable({
    data: rows,
    columns,
    withSorting: true,
    initialState: { sorting: [{ id: "clicks", desc: true }] },
  });
  return (
    <AppDataTable
      table={table}
      className="table table-sm"
      wrapperClassName="overflow-x-auto"
      empty={
        <p className="p-6 text-sm text-muted-foreground">
          <FormattedMessage id="searchPerf.dimensionTable.empty" />
        </p>
      }
    />
  );
}

export function StrikingDistanceTable({
  projectId,
  rows,
}: {
  projectId: string;
  rows: StrikingReport["rows"];
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const anchorRef = useSelectionAnchor();
  const [rowSelection, setRowSelection] = useState({});
  const columns = useMemo(
    () => buildStrikingColumns(anchorRef, intl, projectId),
    [anchorRef, intl, projectId],
  );
  const table = useAppTable({
    data: rows,
    columns,
    withSorting: true,
    withPagination: true,
    enableRowSelection: true,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    getRowId: (row) => `${row.query}::${row.page}`,
    initialState: {
      sorting: [{ id: "impressions", desc: true }],
      // All rows are already loaded; paginate client-side to keep the table
      // short. 50/page by default.
      pagination: { pageIndex: 0, pageSize: 50 },
    },
  });
  const pagination = table.getState().pagination;

  // Rows are query x page; saving/copying dedupes to the query strings.
  const selectedQueries = Array.from(
    new Set(table.getSelectedRowModel().rows.map((row) => row.original.query)),
  );

  const copyKeywords = async () => {
    try {
      await navigator.clipboard.writeText(
        buildListClipboardText(selectedQueries),
      );
      toast.success(
        intl.formatMessage(
          { id: "searchPerf.striking.copySuccess" },
          { count: selectedQueries.length },
        ),
      );
    } catch {
      toast.error(intl.formatMessage({ id: "searchPerf.striking.copyError" }));
    }
  };

  const save = useMutation({
    mutationFn: (keywords: string[]) =>
      saveKeywords({ data: { projectId, keywords } }),
    onSuccess: (_result, keywords) => {
      captureClientEvent("keyword:save", {
        source_feature: "search_performance",
        keyword_count: keywords.length,
      });
      void queryClient.invalidateQueries({
        queryKey: ["savedKeywords", projectId],
      });
      toast.success(
        intl.formatMessage(
          { id: "searchPerf.striking.saveSuccess" },
          { count: keywords.length },
        ),
      );
      setRowSelection({});
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "searchPerf.striking.saveError" }),
        ),
      );
    },
  });

  return (
    <>
      <div className="p-4">
        <AppDataTable
          table={table}
          className="table table-sm"
          wrapperClassName="overflow-x-auto"
        />
      </div>
      <TablePagination
        page={pagination.pageIndex + 1}
        pageSize={pagination.pageSize}
        pageSizes={SEARCH_PERFORMANCE_PAGE_SIZES}
        totalCount={rows.length}
        hasNextPage={table.getCanNextPage()}
        isLoading={false}
        onPageChange={(nextPage) => table.setPageIndex(nextPage - 1)}
        onPageSizeChange={(nextSize) => table.setPageSize(nextSize)}
      />
      <TableBulkActionBar
        selectedCount={selectedQueries.length}
        selectedLabel={intl.formatMessage(
          { id: "searchPerf.striking.selectedLabel" },
          { count: selectedQueries.length },
        )}
        onClear={() => setRowSelection({})}
        actions={
          <div className="flex flex-wrap items-center gap-1 px-1.5 max-sm:py-1.5">
            <TableBulkActionButton
              icon={<Copy className="size-3.5" />}
              onClick={() => void copyKeywords()}
            >
              <FormattedMessage id="searchPerf.striking.copyKeywords" />
            </TableBulkActionButton>
            <TableBulkActionButton
              icon={
                save.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )
              }
              onClick={() => save.mutate(selectedQueries)}
              disabled={save.isPending}
            >
              <FormattedMessage id="searchPerf.striking.saveAsKeywords" />
            </TableBulkActionButton>
            <TrackRankingsMenu
              projectId={projectId}
              queries={selectedQueries}
              sourceFeature="search_performance"
              onAdded={() => setRowSelection({})}
            />
          </div>
        }
      />
    </>
  );
}
