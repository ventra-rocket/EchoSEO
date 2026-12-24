import { useCallback, useMemo, useRef, useState } from "react";
import type { SortingState } from "@tanstack/react-table";
import { toast } from "sonner";
import { FormattedMessage, useIntl } from "react-intl";
import { FileDown, SearchX, Sheet, Trash2 } from "lucide-react";
import {
  AppDataTable,
  useAppTable,
} from "@/client/components/table/AppDataTable";
import {
  TableBulkActionBar,
  TableBulkActionButton,
  TableBulkExportMenu,
} from "@/client/components/table/TableBulkActionBar";
import { buildCsv } from "@/client/lib/csv";
import { downloadCsv } from "@/client/lib/csv";
import { exportTableToSheets } from "@/client/lib/exportToSheets";
import { captureClientEvent } from "@/client/lib/posthog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { removeTrackingKeywords } from "@/serverFunctions/rank-tracking";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { SkeletonList } from "@/client/ui/skeleton";
import type { RankTrackingRow } from "@/types/schemas/rank-tracking";
import { useRankTrackingColumns } from "./RankTrackingColumns";
import {
  buildRankTrackingExport,
  type RankTrackingGscExport,
} from "./RankTrackingTableParts";
import {
  KeywordTrendModal,
  type KeywordTrendTarget,
} from "./KeywordTrendModal";
import { resetRankTrackingSearchActuals } from "./useRankTrackingSearchActuals";
import type { SelectionAnchor } from "@/client/components/table/tableSelection";
import { TablePagination } from "@/client/components/table/TablePagination";
import {
  PINNED_COLUMN_ID,
  sortingWithPinnedFirst,
  sortingWithoutPinned,
} from "./rankTrackingPins";
import { useSetKeywordPinned } from "./useSetKeywordPinned";
import {
  RANK_TABLE_DEFAULT_PAGE_SIZE,
  RANK_TABLE_PAGE_SIZES,
  visibleRankTablePage,
} from "./rankTablePaging";

export function RankTrackingTable({
  rows,
  resultsLoading,
  showDesktop,
  showMobile,
  defaultSortId,
  domain,
  configId,
  projectId,
  locationCode,
  languageCode,
  serpDepth,
  gsc,
  pageResetKey,
  onClearFilters,
}: {
  rows: RankTrackingRow[];
  resultsLoading: boolean;
  showDesktop: boolean;
  showMobile: boolean;
  defaultSortId: string;
  domain: string;
  configId: string;
  projectId: string;
  locationCode: number;
  languageCode: string;
  serpDepth: number;
  /** Null until the Search Console overlay resolves, or when it cannot. */
  gsc: RankTrackingGscExport | null;
  /** Changes with the filters, which returns the table to its first page. */
  pageResetKey: string;
  onClearFilters: () => void;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [showConfirm, setShowConfirm] = useState(false);
  const [trendTarget, setTrendTarget] = useState<KeywordTrendTarget | null>(
    null,
  );
  const selectAnchorRef = useRef<SelectionAnchor | null>(null);

  const handleKeywordClick = useCallback(
    (row: RankTrackingRow) =>
      setTrendTarget({
        trackingKeywordId: row.trackingKeywordId,
        keyword: row.keyword,
      }),
    [],
  );

  const setKeywordPinned = useSetKeywordPinned(projectId, configId);
  const columns = useRankTrackingColumns({
    showDesktop,
    showMobile,
    domain,
    selectAnchorRef,
    onKeywordClick: handleKeywordClick,
    onSetPinned: setKeywordPinned,
    gscComplete: gsc ? gsc.complete : null,
  });

  // The user's sort; pinned keywords always come first on top of it.
  const [sorting, setSorting] = useState<SortingState>([
    { id: defaultSortId, desc: false },
  ]);
  const tableSorting = useMemo(
    () => sortingWithPinnedFirst(sorting),
    [sorting],
  );
  const pageKey = `${JSON.stringify(sorting)}:${pageResetKey}`;
  const [paging, setPaging] = useState({
    page: 1,
    pageSize: RANK_TABLE_DEFAULT_PAGE_SIZE,
    key: pageKey,
  });
  const page = visibleRankTablePage(paging, pageKey, rows.length);

  const table = useAppTable({
    data: rows,
    columns,
    state: {
      sorting: tableSorting,
      columnVisibility: { [PINNED_COLUMN_ID]: false },
      pagination: { pageIndex: page - 1, pageSize: paging.pageSize },
    },
    onSortingChange: (updater) =>
      setSorting(
        sortingWithoutPinned(
          typeof updater === "function" ? updater(tableSorting) : updater,
        ),
      ),
    withSorting: true,
    withPagination: true,
    // A refetch during a check replaces the rows; it must not change the page.
    autoResetPageIndex: false,
    getRowId: (row) => row.trackingKeywordId,
    enableRowSelection: true,
  });

  // Only includes rows that are in the current data (respects parent filtering)
  const selectedRows = table.getSelectedRowModel().rows;
  const selectedCount = selectedRows.length;
  const selectedRankRows = selectedRows.map((row) => row.original);

  const exportSelectionToSheets = () => {
    const { headers, rows: exportRows } = buildRankTrackingExport(
      selectedRankRows,
      showDesktop,
      showMobile,
      gsc,
    );
    void exportTableToSheets({
      headers,
      rows: exportRows,
      feature: "rank_tracking",
    });
  };

  const exportSelectionCsv = () => {
    const { headers, rows: exportRows } = buildRankTrackingExport(
      selectedRankRows,
      showDesktop,
      showMobile,
      gsc,
    );
    const csvRows = exportRows.map((row) =>
      row.map((cell, idx) =>
        idx === 3 && typeof cell === "number" ? cell.toFixed(2) : cell,
      ),
    );
    downloadCsv(
      `rank-tracking-${domain}-selected.csv`,
      buildCsv(headers, csvRows),
    );
    captureClientEvent("rank_tracking:export_csv", { scope: "selection" });
  };

  const removeMutation = useMutation({
    mutationFn: (keywordIds: string[]) =>
      removeTrackingKeywords({ data: { projectId, configId, keywordIds } }),
    onSuccess: (result) => {
      table.resetRowSelection();
      setShowConfirm(false);
      void queryClient.invalidateQueries({
        queryKey: ["rankTrackingResults", projectId, configId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["rankTrackingCostEstimate", projectId, configId],
      });
      // The keywords that remain must not keep showing the overlay read for
      // the set that included the removed ones — see
      // resetRankTrackingSearchActuals for why this has to reset, not invalidate.
      resetRankTrackingSearchActuals(queryClient, projectId, configId);
      toast.success(
        intl.formatMessage(
          { id: "rank.table.remove.success" },
          { removed: result.removed },
        ),
      );
    },
    onError: (error) => {
      setShowConfirm(false);
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "rank.table.remove.errorDefault" }),
        ),
      );
    },
  });

  if (resultsLoading) {
    return (
      <SkeletonList
        className="p-5"
        rows={8}
        label={intl.formatMessage({ id: "ui.loading" })}
      />
    );
  }

  if (rows.length === 0) {
    return (
      <Empty
        role="status"
        icon={<SearchX />}
        title={intl.formatMessage({ id: "rank.table.empty.noMatch" })}
        actions={
          <Button variant="secondary" onClick={onClearFilters}>
            <FormattedMessage id="rank.config.domainList.filterEmpty.clear" />
          </Button>
        }
      />
    );
  }

  return (
    <>
      <TableBulkActionBar
        selectedCount={selectedCount}
        selectedLabel={intl.formatMessage({
          id: "rank.table.bulk.selectedLabel",
        })}
        onClear={() => table.resetRowSelection()}
        actions={
          <div className="flex flex-wrap items-center px-1.5 max-sm:py-1.5">
            <TableBulkActionButton
              icon={<Trash2 className="size-3.5" />}
              onClick={() => setShowConfirm(true)}
              variant="danger"
            >
              <FormattedMessage id="rank.table.bulk.remove" />
            </TableBulkActionButton>
            <TableBulkExportMenu
              actions={[
                {
                  label: intl.formatMessage({
                    id: "rank.table.export.toSheets",
                  }),
                  icon: <Sheet className="size-4" />,
                  onClick: exportSelectionToSheets,
                },
                {
                  label: intl.formatMessage({ id: "rank.table.export.csv" }),
                  icon: <FileDown className="size-4" />,
                  onClick: exportSelectionCsv,
                },
              ]}
            />
          </div>
        }
      />

      <Dialog
        sheet
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title={intl.formatMessage({ id: "rank.table.bulk.removeConfirmTitle" })}
        description={intl.formatMessage(
          { id: "rank.table.bulk.removeConfirmBody" },
          { count: selectedCount },
        )}
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowConfirm(false)}>
              <FormattedMessage id="rank.table.bulk.cancel" />
            </Button>
            <Button
              variant="destructive"
              loading={removeMutation.isPending}
              onClick={() =>
                removeMutation.mutate(selectedRows.map((r) => r.id))
              }
            >
              <FormattedMessage
                id="rank.table.bulk.removeConfirmButton"
                values={{ count: selectedCount }}
              />
            </Button>
          </>
        }
      />

      {trendTarget && (
        <KeywordTrendModal
          target={trendTarget}
          projectId={projectId}
          configId={configId}
          domain={domain}
          locationCode={locationCode}
          languageCode={languageCode}
          serpDepth={serpDepth}
          onClose={() => setTrendTarget(null)}
        />
      )}

      <AppDataTable
        table={table}
        className="table table-sm [&_tr>*:first-child]:w-11 [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5"
      />
      {rows.length > RANK_TABLE_PAGE_SIZES[0] && (
        <TablePagination
          page={page}
          pageSize={paging.pageSize}
          pageSizes={RANK_TABLE_PAGE_SIZES}
          totalCount={rows.length}
          hasNextPage={page * paging.pageSize < rows.length}
          isLoading={false}
          onPageChange={(next) =>
            setPaging({ ...paging, page: next, key: pageKey })
          }
          onPageSizeChange={(next) =>
            setPaging({ page: 1, pageSize: next, key: pageKey })
          }
        />
      )}
    </>
  );
}
