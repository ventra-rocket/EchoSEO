import { useMemo } from "react";
import { SearchX } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  createColumnHelper,
  type ColumnDef,
  type RowSelectionState,
} from "@tanstack/react-table";
import {
  AppDataTable,
  makeSelectionColumn,
  useAppTable,
  useSelectionAnchor,
} from "@/client/components/table/AppDataTable";
import {
  IntentBadge,
  SortHeader,
  type SortDir,
  type SortField,
} from "@/client/features/keywords/components";
import { DifficultyBadge } from "@/client/features/domain/components/DifficultyBadge";
import {
  mergePageSelection,
  type KeywordResearchDisplayRow,
} from "@/client/features/keywords/groupSharedVolumeRows";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import type { KeywordResearchRow } from "@/types/keywords";

type Props = {
  activeFilterCount: number;
  filteredRows: KeywordResearchDisplayRow[];
  overviewKeyword: KeywordResearchRow | null;
  selectedRows: Set<string>;
  setSelectedRows: (rows: Set<string>) => void;
  sortDir: SortDir;
  sortField: SortField;
  toggleSort: (field: SortField) => void;
  resetFilters: () => void;
  handleRowClick: (row: KeywordResearchRow) => void;
};

function SharedVolumeVariants({
  variants,
}: {
  variants: KeywordResearchRow[];
}) {
  if (variants.length === 0) return null;
  const keywords = variants.map((variant) => variant.keyword).join(", ");
  return (
    <span
      className="block max-w-64 truncate text-xs text-muted-foreground"
      title={keywords}
    >
      {keywords}
    </span>
  );
}

const rightAligned = {
  headerClassName: "text-right",
  cellClassName: "whitespace-nowrap text-right tabular-nums",
};

const keywordColumnHelper = createColumnHelper<KeywordResearchDisplayRow>();

export function KeywordResearchTable({
  activeFilterCount,
  filteredRows,
  overviewKeyword,
  selectedRows,
  setSelectedRows,
  sortDir,
  sortField,
  toggleSort,
  resetFilters,
  handleRowClick,
}: Props) {
  const selectAnchorRef = useSelectionAnchor();
  const intl = useIntl();
  const rowSelection = useMemo<RowSelectionState>(
    () =>
      Object.fromEntries(
        filteredRows
          .filter((row) =>
            [
              row.keyword,
              ...row.variants.map((variant) => variant.keyword),
            ].every((keyword) => selectedRows.has(keyword)),
          )
          .map((row) => [row.keyword, true]),
      ) as RowSelectionState,
    [filteredRows, selectedRows],
  );
  const columns = useMemo<ColumnDef<KeywordResearchDisplayRow>[]>(
    () => [
      {
        ...makeSelectionColumn<KeywordResearchDisplayRow>(selectAnchorRef),
        meta: { headerClassName: "w-10 pl-5", cellClassName: "pl-5" },
      },
      keywordColumnHelper.accessor("keyword", {
        header: () => (
          <SortHeader
            label={intl.formatMessage({
              id: "keywordResearch.table.column.keyword",
            })}
            field="keyword"
            current={sortField}
            dir={sortDir}
            onToggle={toggleSort}
          />
        ),
        cell: ({ row }) => (
          <div className="min-w-40">
            <span className="block font-medium break-words">
              {row.original.keyword}
            </span>
            <SharedVolumeVariants variants={row.original.variants} />
          </div>
        ),
      }),
      keywordColumnHelper.accessor("searchVolume", {
        header: () => (
          <SortHeader
            label={intl.formatMessage({
              id: "keywordResearch.table.column.volume",
            })}
            field="searchVolume"
            current={sortField}
            dir={sortDir}
            onToggle={toggleSort}
            className="justify-end"
          />
        ),
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null ? "–" : intl.formatNumber(value);
        },
        meta: rightAligned,
      }),
      keywordColumnHelper.accessor("cpc", {
        header: () => (
          <SortHeader
            label={intl.formatMessage({
              id: "keywordResearch.table.column.cpc",
            })}
            helpText={intl.formatMessage({
              id: "keywordResearch.table.column.cpcHelp",
            })}
            field="cpc"
            current={sortField}
            dir={sortDir}
            onToggle={toggleSort}
            className="justify-end"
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
      keywordColumnHelper.accessor("competition", {
        header: () => (
          <SortHeader
            label={intl.formatMessage({
              id: "keywordResearch.table.column.competition",
            })}
            helpText={intl.formatMessage({
              id: "keywordResearch.table.column.competitionHelp",
            })}
            field="competition"
            current={sortField}
            dir={sortDir}
            onToggle={toggleSort}
            className="justify-end"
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
      keywordColumnHelper.accessor("keywordDifficulty", {
        header: () => (
          <SortHeader
            label={intl.formatMessage({
              id: "keywordResearch.table.column.difficulty",
            })}
            helpText={intl.formatMessage({
              id: "keywordResearch.table.column.difficultyHelp",
            })}
            field="keywordDifficulty"
            current={sortField}
            dir={sortDir}
            onToggle={toggleSort}
            className="justify-end"
          />
        ),
        cell: ({ getValue }) => <DifficultyBadge value={getValue()} />,
        meta: { headerClassName: "text-right", cellClassName: "text-right" },
      }),
      keywordColumnHelper.accessor("intent", {
        header: intl.formatMessage({
          id: "keywordResearch.table.column.intent",
        }),
        cell: ({ getValue }) => <IntentBadge intent={getValue()} />,
        meta: {
          headerClassName: "pr-5",
          cellClassName: "whitespace-nowrap pr-5",
        },
      }),
    ],
    [intl, selectAnchorRef, sortDir, sortField, toggleSort],
  );
  const table = useAppTable({
    data: filteredRows,
    columns,
    state: { rowSelection },
    onRowSelectionChange: (updater) => {
      const next =
        typeof updater === "function" ? updater(rowSelection) : updater;
      const selectedLeaders = new Set(
        Object.entries(next)
          .filter(([, selected]) => selected)
          .map(([keyword]) => keyword),
      );
      setSelectedRows(
        mergePageSelection(selectedRows, filteredRows, selectedLeaders),
      );
    },
    getRowId: (row) => row.keyword,
    enableRowSelection: true,
  });

  if (filteredRows.length === 0) {
    return (
      <Empty
        role="status"
        icon={<SearchX />}
        title={intl.formatMessage({
          id: "keywordResearch.filters.emptyResults",
        })}
        actions={
          activeFilterCount > 0 ? (
            <Button variant="secondary" onClick={resetFilters}>
              <FormattedMessage id="keywordResearch.filters.clearFilters" />
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <AppDataTable
      table={table}
      getRowProps={(row) => ({
        className:
          overviewKeyword?.keyword === row.original.keyword
            ? "cursor-pointer bg-primary/6 shadow-[inset_2px_0_0_var(--color-primary)]"
            : "cursor-pointer",
        onClick: () => handleRowClick(row.original),
      })}
    />
  );
}
