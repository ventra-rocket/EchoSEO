import { memo, useMemo } from "react";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";
import { SearchX } from "lucide-react";
import { useIntl } from "react-intl";
import {
  AppDataTable,
  useAppTable,
} from "@/client/components/table/AppDataTable";
import { ExternalUrlCell } from "@/client/components/table/url";
import { SortableHeader } from "@/client/features/domain/components/SortableHeader";
import {
  FLUSH_TABLE_CLASS,
  NUMBER_COLUMN,
  TABLE_LINK_CLASS,
} from "@/client/features/domain/components/tableStyles";
import { useDomainRenderDebug } from "@/client/features/domain/domainDebug";
import { toPageSortMode } from "@/client/features/domain/utils";
import type {
  DomainSortMode,
  PageRow,
  SortOrder,
} from "@/client/features/domain/types";
import { Empty } from "@/client/ui/empty";

type Props = {
  domain: string;
  rows: PageRow[];
  sortMode: DomainSortMode;
  currentSortOrder: SortOrder;
  onSortClick: (sort: DomainSortMode) => void;
};

const pageColumnHelper = createColumnHelper<PageRow>();

function DomainPagesTableComponent({
  domain,
  rows,
  sortMode,
  currentSortOrder,
  onSortClick,
}: Props) {
  const intl = useIntl();
  const renderStarted = performance.now();
  const columns = useMemo<ColumnDef<PageRow>[]>(
    () => [
      pageColumnHelper.display({
        id: "page",
        header: () =>
          intl.formatMessage({ id: "domainTables.pages.column.page" }),
        cell: ({ row }) => (
          <ExternalUrlCell
            // The full URL keeps the subdomain; see DomainKeywordsTable.
            value={row.original.page}
            label={row.original.relativePath ?? row.original.page}
            baseDomain={domain}
            className={TABLE_LINK_CLASS}
          />
        ),
        meta: {
          cellClassName: "max-w-[420px] truncate font-medium",
        },
      }),
      pageColumnHelper.accessor("organicTraffic", {
        header: () => (
          <SortableHeader
            label={intl.formatMessage({
              id: "domainTables.pages.column.organicTraffic",
            })}
            isActive={toPageSortMode(sortMode) === "traffic"}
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
      pageColumnHelper.accessor("keywords", {
        header: () => (
          <SortableHeader
            label={intl.formatMessage({
              id: "domainTables.pages.column.keywords",
            })}
            isActive={toPageSortMode(sortMode) === "keywords"}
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
    ],
    [currentSortOrder, domain, intl, onSortClick, sortMode],
  );
  // Memoized on purpose: a fresh slice every render defeats TanStack Table's
  // data-keyed memo, so _autoResetPageIndex fires each render and its setState
  // schedules another one — an unbounded render loop that freezes the tab.
  const tableData = useMemo(() => rows.slice(0, 100), [rows]);
  const table = useAppTable({
    data: tableData,
    columns,
  });
  useDomainRenderDebug("DomainPagesTable", {
    rows: rows.length,
    durationMs: Math.round(performance.now() - renderStarted),
    sortMode,
    currentSortOrder,
  });

  return (
    <AppDataTable
      table={table}
      className={FLUSH_TABLE_CLASS}
      empty={
        <Empty
          role="status"
          icon={<SearchX />}
          title={intl.formatMessage({ id: "domainTables.pages.empty" })}
        />
      }
    />
  );
}

export const DomainPagesTable = memo(DomainPagesTableComponent);
