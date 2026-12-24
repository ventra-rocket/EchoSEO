import { memo, useMemo } from "react";
import {
  createColumnHelper,
  type ColumnDef,
  type RowSelectionState,
} from "@tanstack/react-table";
import { SearchX } from "lucide-react";
import { useIntl } from "react-intl";
import {
  AppDataTable,
  makeSelectionColumn,
  useAppTable,
  useSelectionAnchor,
} from "@/client/components/table/AppDataTable";
import { ExternalUrlCell } from "@/client/components/table/url";
import { DifficultyBadge } from "@/client/features/domain/components/DifficultyBadge";
import { SortableHeader } from "@/client/features/domain/components/SortableHeader";
import {
  FLUSH_TABLE_CLASS,
  NUMBER_COLUMN,
  TABLE_LINK_CLASS,
} from "@/client/features/domain/components/tableStyles";
import { useDomainRenderDebug } from "@/client/features/domain/domainDebug";
import type {
  DomainSortMode,
  KeywordRow,
  SortOrder,
} from "@/client/features/domain/types";
import { Empty } from "@/client/ui/empty";

type Props = {
  domain: string;
  rows: KeywordRow[];
  selectedKeywords: Set<string>;
  visibleKeywords: string[];
  sortMode: DomainSortMode;
  currentSortOrder: SortOrder;
  onSortClick: (sort: DomainSortMode) => void;
  onToggleKeyword: (keyword: string) => void;
};

const keywordColumnHelper = createColumnHelper<KeywordRow>();

function DomainKeywordsTableComponent({
  domain,
  rows,
  selectedKeywords,
  visibleKeywords,
  sortMode,
  currentSortOrder,
  onSortClick,
  onToggleKeyword,
}: Props) {
  const intl = useIntl();
  const renderStarted = performance.now();
  const selectAnchorRef = useSelectionAnchor();
  const rowSelection = useMemo<RowSelectionState>(
    () =>
      Object.fromEntries(
        [...selectedKeywords].map((keyword) => [keyword, true]),
      ) as RowSelectionState,
    [selectedKeywords],
  );
  const columns = useMemo<ColumnDef<KeywordRow>[]>(
    () => [
      makeSelectionColumn<KeywordRow>(selectAnchorRef),
      keywordColumnHelper.accessor("keyword", {
        header: () =>
          intl.formatMessage({ id: "domainTables.keywords.column.keyword" }),
        cell: ({ getValue }) => (
          <span className="font-medium">{getValue()}</span>
        ),
        meta: { cellClassName: "min-w-44" },
      }),
      keywordColumnHelper.accessor("position", {
        header: () => (
          <SortableHeader
            label={intl.formatMessage({
              id: "domainTables.keywords.column.rank",
            })}
            isActive={sortMode === "rank"}
            order={currentSortOrder}
            onClick={() => onSortClick("rank")}
          />
        ),
        meta: NUMBER_COLUMN,
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null ? "-" : intl.formatNumber(value);
        },
      }),
      keywordColumnHelper.accessor("searchVolume", {
        header: () => (
          <SortableHeader
            label={intl.formatMessage({
              id: "domainTables.keywords.column.volume",
            })}
            isActive={sortMode === "volume"}
            order={currentSortOrder}
            onClick={() => onSortClick("volume")}
          />
        ),
        meta: NUMBER_COLUMN,
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null ? "-" : intl.formatNumber(value);
        },
      }),
      keywordColumnHelper.accessor("traffic", {
        header: () => (
          <SortableHeader
            label={intl.formatMessage({
              id: "domainTables.keywords.column.traffic",
            })}
            isActive={sortMode === "traffic"}
            order={currentSortOrder}
            onClick={() => onSortClick("traffic")}
          />
        ),
        meta: NUMBER_COLUMN,
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null ? "-" : intl.formatNumber(Math.round(value));
        },
      }),
      keywordColumnHelper.accessor("cpc", {
        header: () => (
          <SortableHeader
            label={intl.formatMessage({
              id: "domainTables.keywords.column.cpc",
            })}
            helpText={intl.formatMessage({
              id: "domainTables.keywords.column.cpcTooltip",
            })}
            isActive={sortMode === "cpc"}
            order={currentSortOrder}
            onClick={() => onSortClick("cpc")}
          />
        ),
        meta: NUMBER_COLUMN,
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null
            ? "-"
            : intl.formatNumber(value, {
                style: "currency",
                currency: "USD",
              });
        },
      }),
      keywordColumnHelper.display({
        id: "url",
        header: () =>
          intl.formatMessage({ id: "domainTables.keywords.column.url" }),
        cell: ({ row }) => (
          <ExternalUrlCell
            // The full URL keeps the subdomain; the path alone would resolve
            // against the searched root domain and open the wrong page.
            value={row.original.url || row.original.relativeUrl}
            label={row.original.relativeUrl ?? row.original.url ?? ""}
            baseDomain={domain}
            className={TABLE_LINK_CLASS}
          />
        ),
        meta: {
          headerClassName: "pl-6",
          cellClassName: "max-w-[260px] truncate pl-6 text-muted-foreground",
        },
      }),
      keywordColumnHelper.accessor("keywordDifficulty", {
        header: () => (
          <SortableHeader
            label={intl.formatMessage({
              id: "domainTables.keywords.column.score",
            })}
            helpText={intl.formatMessage({
              id: "domainTables.keywords.column.scoreTooltip",
            })}
            isActive={sortMode === "score"}
            order={currentSortOrder}
            onClick={() => onSortClick("score")}
          />
        ),
        cell: ({ getValue }) => <DifficultyBadge value={getValue()} />,
        meta: NUMBER_COLUMN,
      }),
    ],
    [currentSortOrder, domain, intl, onSortClick, selectAnchorRef, sortMode],
  );
  const table = useAppTable({
    data: rows,
    columns,
    state: { rowSelection },
    onRowSelectionChange: (updater) => {
      const next =
        typeof updater === "function" ? updater(rowSelection) : updater;
      const selected = Object.entries(next)
        .filter(([, value]) => value)
        .map(([keyword]) => keyword);
      for (const keyword of visibleKeywords) {
        const shouldBeSelected = selected.includes(keyword);
        if (selectedKeywords.has(keyword) !== shouldBeSelected) {
          onToggleKeyword(keyword);
        }
      }
    },
    getRowId: (row) => row.keyword,
    enableRowSelection: true,
  });
  useDomainRenderDebug("DomainKeywordsTable", {
    rows: rows.length,
    selectedCount: selectedKeywords.size,
    durationMs: Math.round(performance.now() - renderStarted),
    sortMode,
    currentSortOrder,
  });

  return (
    <>
      <AppDataTable
        table={table}
        className={FLUSH_TABLE_CLASS}
        empty={
          <Empty
            role="status"
            icon={<SearchX />}
            title={intl.formatMessage({ id: "domainTables.keywords.empty" })}
          />
        }
      />
      {rows.length > 0 ? (
        <p className="border-t border-border px-5 py-2.5 text-[13px] text-muted-foreground tabular-nums">
          {selectedKeywords.size > 0
            ? `${intl.formatNumber(selectedKeywords.size)} ${intl.formatMessage({ id: "common.table.selected" })}`
            : intl.formatMessage({ id: "domainTables.keywords.selectionHint" })}
        </p>
      ) : null}
    </>
  );
}

export const DomainKeywordsTable = memo(DomainKeywordsTableComponent);
