import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";
import { Copy, Loader2, Save, Search } from "lucide-react";
import { FormattedMessage, useIntl, type IntlShape } from "react-intl";
import { toast } from "sonner";
import {
  AppDataTable,
  makeSelectionColumn,
  useAppTable,
  useSelectionAnchor,
} from "@/client/components/table/AppDataTable";
import { numericNullsLast } from "@/client/components/table/nullSafeSort";
import { SortableHeader } from "@/client/components/table/SortableHeader";
import {
  TableBulkActionBar,
  TableBulkActionButton,
} from "@/client/components/table/TableBulkActionBar";
import { TablePagination } from "@/client/components/table/TablePagination";
import { TrackRankingsMenu } from "@/client/features/search-performance/TrackRankingsMenu";
import { buildListClipboardText } from "@/client/lib/clipboard";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import { saveKeywords } from "@/serverFunctions/keywords";
import type { KeywordIdea } from "@/shared/keyword-ideas";

const PAGE_SIZES = [50, 100, 200] as const;
// saveKeywords takes at most this many keywords per call.
const MAX_SAVED_AT_ONCE = 500;
const NO_DATA = "\u2014";

const helper = createColumnHelper<KeywordIdea>();
const rightAligned = {
  headerClassName: "text-right",
  cellClassName: "text-right tabular-nums",
};

function siteColumn(
  intl: IntlShape,
  metric: "impressions" | "clicks" | "position",
): ColumnDef<KeywordIdea> {
  return helper.accessor((idea) => idea.site?.[metric] ?? null, {
    id: metric,
    sortingFn: numericNullsLast,
    // Position 1 is the best one, so it sorts ascending first.
    sortDescFirst: metric !== "position",
    header: ({ column }) => (
      <SortableHeader
        column={column}
        label={intl.formatMessage({ id: `keywordIdeas.column.${metric}` })}
        align="right"
      />
    ),
    cell: ({ getValue }) => {
      const value = getValue();
      if (value === null) return NO_DATA;
      return intl.formatNumber(value, {
        maximumFractionDigits: metric === "position" ? 1 : 0,
      });
    },
    meta: rightAligned,
  }) as ColumnDef<KeywordIdea>;
}

export function KeywordIdeasTable({
  projectId,
  ideas,
  market,
  showSiteData,
  onExplore,
}: {
  projectId: string;
  ideas: KeywordIdea[];
  market: { locationCode: number; languageCode: string };
  /** Search Console answered, so its columns mean something. */
  showSiteData: boolean;
  onExplore: (keyword: string) => void;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const anchorRef = useSelectionAnchor();
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});

  const columns = useMemo<ColumnDef<KeywordIdea>[]>(
    () => [
      makeSelectionColumn<KeywordIdea>(anchorRef),
      {
        accessorKey: "keyword",
        enableSorting: false,
        header: () => intl.formatMessage({ id: "keywordIdeas.column.keyword" }),
        cell: ({ row: { original } }) => (
          <span className="flex items-center gap-2">
            <span className="break-words">{original.keyword}</span>
            <button
              type="button"
              className="btn btn-ghost btn-xs btn-square"
              title={intl.formatMessage({ id: "keywordIdeas.explore" })}
              aria-label={intl.formatMessage(
                { id: "keywordIdeas.exploreKeyword" },
                { keyword: original.keyword },
              )}
              onClick={() => onExplore(original.keyword)}
            >
              <Search className="size-3.5" />
            </button>
          </span>
        ),
      },
      {
        accessorKey: "group",
        enableSorting: false,
        header: () => intl.formatMessage({ id: "keywordIdeas.column.group" }),
        cell: ({ row: { original } }) =>
          original.group === "other" ? null : (
            <span className="badge badge-ghost badge-sm whitespace-nowrap">
              {intl.formatMessage({
                id: `keywordIdeas.group.${original.group}`,
              })}
            </span>
          ),
      },
      ...(showSiteData
        ? [
            siteColumn(intl, "impressions"),
            siteColumn(intl, "clicks"),
            siteColumn(intl, "position"),
          ]
        : []),
    ],
    [anchorRef, intl, onExplore, showSiteData],
  );
  const table = useAppTable({
    data: ideas,
    columns,
    withSorting: true,
    withPagination: true,
    enableRowSelection: true,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    getRowId: (idea) => idea.keyword,
    initialState: { pagination: { pageIndex: 0, pageSize: PAGE_SIZES[0] } },
  });
  const pagination = table.getState().pagination;
  const selected = table
    .getSelectedRowModel()
    .rows.map((row) => row.original.keyword);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildListClipboardText(selected));
      toast.success(
        intl.formatMessage(
          { id: "keywordIdeas.copied" },
          { count: selected.length },
        ),
      );
    } catch {
      toast.error(intl.formatMessage({ id: "keywordIdeas.copyError" }));
    }
  };
  const save = useMutation({
    mutationFn: async (keywords: string[]) => {
      for (let i = 0; i < keywords.length; i += MAX_SAVED_AT_ONCE) {
        await saveKeywords({
          data: {
            projectId,
            keywords: keywords.slice(i, i + MAX_SAVED_AT_ONCE),
            ...market,
          },
        });
      }
    },
    onSuccess: (_result, keywords) => {
      captureClientEvent("keyword:save", {
        source_feature: "keyword_ideas",
        keyword_count: keywords.length,
      });
      void queryClient.invalidateQueries({
        queryKey: ["savedKeywords", projectId],
      });
      toast.success(
        intl.formatMessage(
          { id: "keywordIdeas.saved" },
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
          intl.formatMessage({ id: "keywordIdeas.saveError" }),
        ),
      );
    },
  });

  return (
    <div>
      <AppDataTable
        table={table}
        className="table table-sm"
        empty={
          <p className="p-6 text-sm text-base-content/70">
            <FormattedMessage id="keywordIdeas.noMatches" />
          </p>
        }
      />
      <TablePagination
        page={pagination.pageIndex + 1}
        pageSize={pagination.pageSize}
        pageSizes={PAGE_SIZES}
        totalCount={ideas.length}
        hasNextPage={table.getCanNextPage()}
        isLoading={false}
        onPageChange={(page) => table.setPageIndex(page - 1)}
        onPageSizeChange={(size) => table.setPageSize(size)}
      />
      <TableBulkActionBar
        selectedCount={selected.length}
        selectedLabel={intl.formatMessage(
          { id: "keywordIdeas.selected" },
          { count: selected.length },
        )}
        onClear={() => setRowSelection({})}
        actions={
          <div className="flex items-center gap-1 px-1.5">
            <TableBulkActionButton
              icon={<Copy className="size-3.5" />}
              onClick={() => void copy()}
            >
              <FormattedMessage id="keywordIdeas.copy" />
            </TableBulkActionButton>
            <TableBulkActionButton
              icon={
                save.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )
              }
              onClick={() => save.mutate(selected)}
              disabled={save.isPending}
            >
              <FormattedMessage id="keywordIdeas.save" />
            </TableBulkActionButton>
            <TrackRankingsMenu
              projectId={projectId}
              queries={selected}
              sourceFeature="keyword_ideas"
              onAdded={() => setRowSelection({})}
            />
          </div>
        }
      />
    </div>
  );
}
