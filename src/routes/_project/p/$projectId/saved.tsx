import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type {
  OnChangeFn,
  RowSelectionState,
  SortingState,
} from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import { Bookmark } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { Page } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { TablePagination } from "@/client/components/table/TablePagination";
import { DeleteSavedKeywordsDialog } from "@/client/features/saved-keywords/DeleteSavedKeywordsDialog";
import { ImportKeywordsButton } from "@/client/features/saved-keywords/ImportKeywordsDialog";
import { SavedKeywordsActions } from "@/client/features/saved-keywords/SavedKeywordsActions";
import { SavedKeywordsBulkActionBar } from "@/client/features/saved-keywords/SavedKeywordsBulkActionBar";
import { SavedKeywordsBulkTagsDialog } from "@/client/features/saved-keywords/SavedKeywordsBulkTagsDialog";
import { SavedKeywordsFilters } from "@/client/features/saved-keywords/SavedKeywordsFilters";
import { SavedKeywordsTable } from "@/client/features/saved-keywords/SavedKeywordsTable";
import { compileSavedKeywordsFilters } from "@/client/features/saved-keywords/savedKeywordsFilterTypes";
import {
  SAVED_KEYWORD_PAGE_SIZES,
  toSavedKeywordSort,
} from "@/client/features/saved-keywords/savedKeywordsUtils";
import { useSavedKeywordsExport } from "@/client/features/saved-keywords/useSavedKeywordsExport";
import { useSavedKeywordsFilters } from "@/client/features/saved-keywords/useSavedKeywordsFilters";
import { useSavedKeywordsMutations } from "@/client/features/saved-keywords/useSavedKeywordsMutations";
import { useTagManage } from "@/client/features/saved-keywords/useTagManage";
import { buildListClipboardText } from "@/client/lib/clipboard";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { getSavedKeywords } from "@/serverFunctions/keywords";
import type { SavedKeywordTag } from "@/types/keywords";
import { sort as sortCopy } from "remeda";

export const Route = createFileRoute("/_project/p/$projectId/saved")({
  component: SavedKeywordsPage,
});

const FILTER_DEBOUNCE_MS = 350;

function SavedKeywordsPage() {
  const intl = useIntl();
  const { projectId } = Route.useParams();
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] =
    useState<(typeof SAVED_KEYWORD_PAGE_SIZES)[number]>(50);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "fetchedAt", desc: true },
  ]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);

  const filters = useSavedKeywordsFilters();
  const [committedFilterValues, setCommittedFilterValues] = useState(
    filters.values,
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCommittedFilterValues(filters.values);
      setPage(1);
    }, FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [filters.values]);

  const appliedFilters = useMemo(
    () => compileSavedKeywordsFilters(committedFilterValues),
    [committedFilterValues],
  );
  const exportFilters = useMemo(
    () => compileSavedKeywordsFilters(filters.values),
    [filters.values],
  );

  const sortState = sorting[0];
  const sort = toSavedKeywordSort(sortState?.id);
  const order: "asc" | "desc" = sortState
    ? sortState.desc
      ? "desc"
      : "asc"
    : "desc";
  const tagFilterKey = selectedTagIds.join("|");
  const hasActiveFilters =
    filters.activeFilterCount > 0 || selectedTagIds.length > 0;

  const queryInput = useMemo(
    () => ({
      projectId,
      ...appliedFilters,
      tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined,
      page,
      pageSize,
      sort,
      order,
    }),
    [appliedFilters, order, page, pageSize, projectId, selectedTagIds, sort],
  );

  const savedQuery = useQuery({
    queryKey: ["savedKeywords", projectId, queryInput],
    queryFn: () => getSavedKeywords({ data: queryInput }),
    placeholderData: keepPreviousData,
  });

  const { data, isLoading, isFetching } = savedQuery;

  const savedKeywords = data?.rows ?? [];
  const availableTags = data?.tags ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const selectedRows = savedKeywords.filter((row) => rowSelection[row.id]);
  const selectedIds = selectedRows.map((row) => row.id);
  const selectedCount = selectedIds.length;

  const selectedRowTags = useMemo<SavedKeywordTag[]>(() => {
    const map = new Map<string, SavedKeywordTag>();
    for (const row of selectedRows) {
      for (const tag of row.tags) {
        if (!map.has(tag.id)) map.set(tag.id, tag);
      }
    }
    return sortCopy([...map.values()], (a, b) =>
      a.normalizedName.localeCompare(b.normalizedName),
    );
  }, [selectedRows]);

  useEffect(() => {
    setRowSelection({});
  }, [page, pageSize, appliedFilters, tagFilterKey, sort, order]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const { removeMutation, tagMutation, refreshMetricsMutation } =
    useSavedKeywordsMutations({
      projectId,
      onRemoved: () => {
        setRowSelection({});
        setShowConfirm(false);
        setRemoveError(null);
      },
      onRemoveError: setRemoveError,
      onTagged: () => {
        setRowSelection({});
        setShowTagModal(false);
      },
    });

  const tagManage = useTagManage(projectId);
  const exporter = useSavedKeywordsExport({
    projectId,
    appliedFilters: exportFilters,
    selectedTagIds,
    sort,
    order,
  });

  const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
    setSorting((current) =>
      typeof updater === "function" ? updater(current) : updater,
    );
    setPage(1);
  };

  const handleDeleteTag = async (tagId: string) => {
    const ok = await tagManage.deleteTag(tagId);
    if (ok) {
      setSelectedTagIds((current) => current.filter((id) => id !== tagId));
    }
  };

  const handleClearAllFilters = () => {
    filters.resetFilters();
    setSelectedTagIds([]);
    setPage(1);
  };

  // Nothing saved at all, as opposed to nothing that matches the filters.
  const isEmpty = data !== undefined && totalCount === 0 && !hasActiveFilters;

  return (
    <Page
      title={<FormattedMessage id="nav.savedKeywords" />}
      description={<FormattedMessage id="saved.header.subtitle" />}
      actions={
        isEmpty ? null : (
          <>
            <SavedKeywordsActions
              disabled={totalCount === 0}
              exporting={exporter.exporting != null}
              metricsRefreshing={refreshMetricsMutation.isPending}
              onExportCsv={() => void exporter.exportFilteredCsv()}
              onExportSheets={() => void exporter.exportFilteredSheets()}
              onRefreshMetrics={() => refreshMetricsMutation.mutate()}
            />
            <ImportKeywordsButton projectId={projectId} />
          </>
        )
      }
    >
      {savedQuery.isError ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            savedQuery.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void savedQuery.refetch()}
          isRetrying={isFetching}
        />
      ) : isEmpty ? (
        <SavedKeywordsStart projectId={projectId} />
      ) : (
        // Not clipped: the tag list opens out of the toolbar.
        <section className="rounded-2xl border border-border bg-card shadow-xs">
          <SavedKeywordsFilters
            filtersForm={filters.filtersForm}
            activeFilterCount={filters.activeFilterCount}
            showFilters={showFilters}
            totalCount={data ? totalCount : null}
            isFetching={isFetching && !isLoading}
            onToggleFilters={() => setShowFilters((v) => !v)}
            onResetAllFilters={handleClearAllFilters}
            availableTags={availableTags}
            selectedTagIds={selectedTagIds}
            busyTagIds={tagManage.busyTagIds}
            onToggleTagFilter={(tagId) => {
              setSelectedTagIds((current) =>
                current.includes(tagId)
                  ? current.filter((id) => id !== tagId)
                  : [...current, tagId],
              );
              setPage(1);
            }}
            onClearTagSelection={() => {
              setSelectedTagIds([]);
              setPage(1);
            }}
            onUpdateTag={(input) => void tagManage.updateTag(input)}
            onDeleteTag={(tagId) => void handleDeleteTag(tagId)}
          />
          <SavedKeywordsTable
            rows={savedKeywords}
            rowSelection={rowSelection}
            sorting={sorting}
            isLoading={isLoading}
            onClearFilters={handleClearAllFilters}
            onRowSelectionChange={setRowSelection}
            onSortingChange={handleSortingChange}
          />
          {totalCount > 0 ? (
            <TablePagination
              page={page}
              pageSize={pageSize}
              pageSizes={SAVED_KEYWORD_PAGE_SIZES}
              totalCount={totalCount}
              hasNextPage={page < totalPages}
              isLoading={isFetching}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(
                  SAVED_KEYWORD_PAGE_SIZES.find((size) => size === next) ?? 50,
                );
                setPage(1);
              }}
            />
          ) : null}
        </section>
      )}

      <SavedKeywordsBulkActionBar
        selectedCount={selectedCount}
        exportingSelection={exporter.exportingSelection}
        onCopy={() => {
          void navigator.clipboard.writeText(
            buildListClipboardText(selectedRows.map((row) => row.keyword)),
          );
          toast.success(
            intl.formatMessage(
              { id: "saved.table.copy.success" },
              { count: selectedCount },
            ),
          );
        }}
        onOpenTags={() => setShowTagModal(true)}
        onExportCsv={() => exporter.exportSelectionCsv(selectedRows)}
        onExportSheets={() => void exporter.exportSelectionSheets(selectedRows)}
        onDelete={() => setShowConfirm(true)}
        onClear={() => setRowSelection({})}
      />

      {showConfirm ? (
        <DeleteSavedKeywordsDialog
          selectedCount={selectedCount}
          error={removeError}
          isPending={removeMutation.isPending}
          onClose={() => {
            setShowConfirm(false);
            setRemoveError(null);
          }}
          onConfirm={() => removeMutation.mutate(selectedIds)}
        />
      ) : null}

      {showTagModal ? (
        <SavedKeywordsBulkTagsDialog
          availableTags={availableTags}
          selectedCount={selectedCount}
          selectedRowTags={selectedRowTags}
          isPending={tagMutation.isPending}
          onClose={() => setShowTagModal(false)}
          onApply={({ addTags, removeTagIds }) =>
            tagMutation.mutate({
              savedKeywordIds: selectedIds,
              addTags,
              removeTagIds,
            })
          }
        />
      ) : null}
    </Page>
  );
}

function SavedKeywordsStart({ projectId }: { projectId: string }) {
  return (
    <Empty
      bordered
      size="lg"
      icon={<Bookmark />}
      title={<FormattedMessage id="saved.table.empty.title" />}
      description={<FormattedMessage id="saved.table.empty.body" />}
      actions={
        <>
          <Link
            to="/p/$projectId/keywords"
            params={{ projectId }}
            className={buttonClass("primary", "lg")}
          >
            <FormattedMessage id="saved.table.empty.find" />
          </Link>
          <ImportKeywordsButton projectId={projectId} variant="secondary" />
        </>
      }
    />
  );
}
