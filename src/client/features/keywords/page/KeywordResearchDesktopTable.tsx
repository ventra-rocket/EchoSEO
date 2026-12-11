import { useMemo } from "react";
import { useIntl } from "react-intl";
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
import type { KeywordResearchRow } from "@/types/keywords";
import { EmptyFilterResults } from "./keywordResearchDesktopFilters";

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
      className="block max-w-64 truncate text-xs font-normal text-base-content/50"
      title={keywords}
    >
      {keywords}
    </span>
  );
}

const keywordColumnHelper = createColumnHelper<KeywordResearchDisplayRow>();

export function KeywordResearchDesktopTable({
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
      makeSelectionColumn<KeywordResearchDisplayRow>(selectAnchorRef),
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
            className="min-w-48 md:min-w-0"
          />
        ),
        cell: ({ row }) => (
          <div className="min-w-48 md:min-w-0">
            <span
              className="block whitespace-normal break-words font-medium capitalize md:truncate"
              title={row.original.keyword}
            >
              {row.original.keyword}
            </span>
            <SharedVolumeVariants variants={row.original.variants} />
          </div>
        ),
        meta: {
          headerClassName: "min-w-48 md:min-w-0",
          cellClassName: "min-w-48 md:min-w-0",
        },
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
          return value == null ? "-" : intl.formatNumber(value);
        },
        meta: {
          headerClassName: "text-right",
          cellClassName:
            "whitespace-nowrap text-right tabular-nums text-base-content/70",
        },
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
            ? "-"
            : intl.formatNumber(value, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              });
        },
        meta: {
          headerClassName: "text-right",
          cellClassName:
            "whitespace-nowrap text-right tabular-nums text-base-content/70",
        },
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
            ? "-"
            : intl.formatNumber(value, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              });
        },
        meta: {
          headerClassName: "text-right",
          cellClassName:
            "whitespace-nowrap text-right tabular-nums text-base-content/70",
        },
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
          headerClassName: "text-center",
          cellClassName: "whitespace-nowrap text-center",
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

  return (
    <div className="flex-1 min-h-0">
      {filteredRows.length === 0 ? (
        <EmptyFilterResults
          activeFilterCount={activeFilterCount}
          resetFilters={resetFilters}
        />
      ) : (
        <AppDataTable
          table={table}
          className="table table-xs min-w-max md:w-full"
          wrapperClassName="h-full overflow-auto"
          getRowProps={(row) => ({
            className: `cursor-pointer border-b border-base-200 hover:bg-base-200/50 ${
              overviewKeyword?.keyword === row.original.keyword
                ? "bg-primary/5 border-l-2 border-l-primary"
                : ""
            }`,
            onClick: () => handleRowClick(row.original),
          })}
        />
      )}
    </div>
  );
}
