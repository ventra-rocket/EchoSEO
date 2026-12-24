import {
  createColumnHelper,
  type ColumnDef,
  type OnChangeFn,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { SearchX } from "lucide-react";
import { useMemo } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  AppDataTable,
  makeSelectionColumn,
  useAppTable,
  useSelectionAnchor,
} from "@/client/components/table/AppDataTable";
import { SortableHeader } from "@/client/components/table/SortableHeader";
import { DifficultyBadge } from "@/client/features/domain/components/DifficultyBadge";
import { IntentBadge } from "@/client/features/keywords/components";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";
import type { KeywordIntent, SavedKeywordRow } from "@/types/keywords";
import { TagChip } from "./TagChip";
import {
  formatSavedKeywordDate,
  formatSavedKeywordNumber,
} from "./savedKeywordsUtils";

const rightAligned = {
  headerClassName: "text-right",
  cellClassName: "text-right tabular-nums whitespace-nowrap",
};

const columnHelper = createColumnHelper<SavedKeywordRow>();

export function SavedKeywordsTable({
  rows,
  rowSelection,
  sorting,
  isLoading,
  onClearFilters,
  onRowSelectionChange,
  onSortingChange,
}: {
  rows: SavedKeywordRow[];
  rowSelection: RowSelectionState;
  sorting: SortingState;
  isLoading: boolean;
  onClearFilters: () => void;
  onRowSelectionChange: OnChangeFn<RowSelectionState>;
  onSortingChange: OnChangeFn<SortingState>;
}) {
  const intl = useIntl();
  const selectAnchorRef = useSelectionAnchor();
  const columns = useMemo<ColumnDef<SavedKeywordRow>[]>(
    () => [
      {
        ...makeSelectionColumn<SavedKeywordRow>(selectAnchorRef),
        meta: { headerClassName: "w-10 pl-5", cellClassName: "pl-5" },
      },
      columnHelper.accessor("keyword", {
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({ id: "saved.table.column.keyword" })}
          />
        ),
        cell: ({ getValue }) => (
          <span className="block min-w-40 font-medium break-words">
            {getValue()}
          </span>
        ),
      }),
      columnHelper.accessor("searchVolume", {
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({ id: "saved.table.column.volume" })}
            align="right"
          />
        ),
        cell: ({ getValue }) => formatSavedKeywordNumber(intl, getValue()),
        meta: rightAligned,
      }),
      columnHelper.accessor("cpc", {
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({ id: "saved.table.column.cpc" })}
            align="right"
          />
        ),
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null
            ? "–"
            : intl.formatNumber(value, {
                style: "currency",
                currency: "USD",
              });
        },
        meta: rightAligned,
      }),
      columnHelper.accessor("competition", {
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({
              id: "saved.table.column.competition",
            })}
            helpText={intl.formatMessage({
              id: "saved.table.tooltip.competition",
            })}
            align="right"
          />
        ),
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null
            ? "–"
            : intl.formatNumber(value, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              });
        },
        meta: rightAligned,
      }),
      columnHelper.accessor("keywordDifficulty", {
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({
              id: "saved.table.column.difficulty",
            })}
            helpText={intl.formatMessage({
              id: "saved.table.tooltip.difficulty",
            })}
            align="right"
          />
        ),
        cell: ({ getValue }) => <DifficultyBadge value={getValue()} />,
        meta: rightAligned,
      }),
      columnHelper.accessor("intent", {
        header: () => intl.formatMessage({ id: "saved.table.column.intent" }),
        cell: ({ getValue }) => (
          <IntentBadge intent={normalizeIntent(getValue())} />
        ),
        enableSorting: false,
      }),
      columnHelper.display({
        id: "tags",
        header: () => intl.formatMessage({ id: "saved.table.column.tags" }),
        cell: ({ row }) => <TagList tags={row.original.tags} />,
        enableSorting: false,
        meta: { cellClassName: "min-w-40 max-w-64" },
      }),
      columnHelper.accessor("fetchedAt", {
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={intl.formatMessage({
              id: "saved.table.column.lastFetched",
            })}
          />
        ),
        cell: ({ getValue }) => (
          <span className="text-[13px] whitespace-nowrap text-muted-foreground">
            {formatSavedKeywordDate(intl, getValue())}
          </span>
        ),
        meta: { headerClassName: "pr-5", cellClassName: "pr-5" },
      }),
    ],
    [intl, selectAnchorRef],
  );
  const table = useAppTable({
    data: rows,
    columns,
    state: { rowSelection, sorting },
    onRowSelectionChange,
    onSortingChange,
    getRowId: (row) => row.id,
    enableRowSelection: true,
    manualSorting: true,
  });

  return (
    <AppDataTable
      table={table}
      isLoading={isLoading}
      loading={<SavedKeywordsSkeleton />}
      empty={
        <Empty
          role="status"
          icon={<SearchX />}
          title={intl.formatMessage({ id: "saved.table.empty.noMatch" })}
          actions={
            <Button variant="secondary" onClick={onClearFilters}>
              <FormattedMessage id="keywordResearch.filters.clearFilters" />
            </Button>
          }
        />
      }
    />
  );
}

function normalizeIntent(value: string | null): KeywordIntent {
  switch (value) {
    case "informational":
    case "commercial":
    case "transactional":
    case "navigational":
    case "unknown":
      return value;
    default:
      return "unknown";
  }
}

function TagList({ tags }: { tags: SavedKeywordRow["tags"] }) {
  if (tags.length === 0) {
    return <span className="text-muted-foreground">–</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <TagChip key={tag.id} tag={tag} size="xs" />
      ))}
    </div>
  );
}

function SavedKeywordsSkeleton() {
  return (
    <div className="divide-y divide-border" aria-busy>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex items-center gap-5 px-5 py-3.5">
          <Skeleton className="size-4 shrink-0" />
          <Skeleton
            className="h-4"
            style={{ width: `${34 - ((index * 7) % 16)}%` }}
          />
          <Skeleton className="ml-auto h-4 w-14" />
          <Skeleton className="h-4 w-12 max-sm:hidden" />
          <Skeleton className="size-6 max-sm:hidden" />
          <Skeleton className="h-5 w-24 max-sm:hidden" />
          <Skeleton className="h-4 w-20 max-lg:hidden" />
        </div>
      ))}
    </div>
  );
}
