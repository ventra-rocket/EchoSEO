import { useMemo, type MutableRefObject } from "react";
import { useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { cn, focusRing } from "@/client/ui/lib/utils";
import type { ColumnDef } from "@tanstack/react-table";
import { makeSelectionColumn } from "@/client/components/table/AppDataTable";
import type { RankTrackingRow } from "@/types/schemas/rank-tracking";
import {
  CpcCell,
  DeviceRankCell,
  DeviceUrlCell,
  DifficultyCell,
  GscCountCell,
  GscPositionCell,
  VolumeCell,
} from "./RankTrackingTableParts";
import { HEADER_TOOLTIP_IDS, NUMERIC, SortableHeader } from "./RankTableHeader";
import { SerpFeatureTags } from "./SerpFeatureTags";
import type { SelectionAnchor } from "@/client/components/table/tableSelection";
import {
  PinButton,
  pinnedColumn,
  type SetKeywordPinned,
} from "./rankTrackingPins";

const STICKY =
  "sticky left-0 z-10 bg-card max-md:shadow-[1px_0_0_var(--color-border)]";

// Missing metrics sort last in BOTH directions via TanStack's `sortUndefined`,
// which resolves undefined before the desc negation. A custom comparator that
// returned ±1 for nulls could not: the table multiplies its result by -1 when
// sorting descending, so "no data" rows jumped to the top of a desc sort — the
// one place a reader is looking for the strongest values. `sortUndefined` only
// recognises `undefined`, never `null`, so each accessor below maps null to it.

const volumeColumn: ColumnDef<RankTrackingRow> = {
  id: "volume",
  accessorFn: (row) => row.searchVolume ?? undefined,
  header: ({ column }) => {
    const intl = useIntl();
    return (
      <SortableHeader
        column={column}
        label={intl.formatMessage({ id: "rank.table.column.volume" })}
        id="volume"
        align="right"
      />
    );
  },
  size: 90,
  meta: NUMERIC,
  cell: ({ getValue }) => (
    <VolumeCell value={getValue<number | undefined>() ?? null} />
  ),
  sortUndefined: "last",
};

const kdColumn: ColumnDef<RankTrackingRow> = {
  id: "kd",
  accessorFn: (row) => row.keywordDifficulty ?? undefined,
  header: ({ column }) => {
    const intl = useIntl();
    return (
      <SortableHeader
        column={column}
        label={intl.formatMessage({ id: "rank.table.column.kd" })}
        id="kd"
        align="right"
      />
    );
  },
  size: 70,
  meta: NUMERIC,
  cell: ({ getValue }) => (
    <DifficultyCell value={getValue<number | undefined>() ?? null} />
  ),
  sortUndefined: "last",
};

const cpcColumn: ColumnDef<RankTrackingRow> = {
  id: "cpc",
  accessorFn: (row) => row.cpc ?? undefined,
  header: ({ column }) => {
    const intl = useIntl();
    return (
      <SortableHeader
        column={column}
        label={intl.formatMessage({ id: "rank.table.column.cpc" })}
        id="cpc"
        align="right"
      />
    );
  },
  size: 80,
  meta: NUMERIC,
  cell: ({ getValue }) => (
    <CpcCell value={getValue<number | undefined>() ?? null} />
  ),
  sortUndefined: "last",
};

function makeKeywordColumn(
  onKeywordClick: (row: RankTrackingRow) => void,
  onSetPinned: SetKeywordPinned,
): ColumnDef<RankTrackingRow> {
  return {
    id: "keyword",
    accessorKey: "keyword",
    // Stays in view while the metrics scroll sideways on a phone.
    meta: {
      headerClassName: `${STICKY} pl-10`,
      cellClassName: STICKY,
    },
    header: ({ column }) => {
      const intl = useIntl();
      return (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "rank.table.column.keyword" })}
          id="keyword"
        />
      );
    },
    cell: ({ row }) => {
      const intl = useIntl();
      return (
        <div className="flex min-w-36 items-center gap-1 md:whitespace-nowrap">
          <PinButton row={row.original} onSetPinned={onSetPinned} />
          <button
            type="button"
            className={cn(
              "cursor-pointer rounded-sm text-left font-medium underline-offset-2 hover:underline",
              focusRing,
            )}
            onClick={() => onKeywordClick(row.original)}
            title={intl.formatMessage({
              id: "rank.table.column.viewPositionHistory",
            })}
          >
            {row.original.keyword}
          </button>
          {row.original.matchCase && (
            <Badge
              size="sm"
              className="cursor-help"
              title={intl.formatMessage({
                id: "rank.table.matchCaseBadgeHint",
              })}
            >
              {intl.formatMessage({ id: "rank.table.matchCaseBadge" })}
            </Badge>
          )}
        </div>
      );
    },
    sortingFn: "alphanumeric",
  };
}

function makeDeviceColumn(
  device: "desktop" | "mobile",
): ColumnDef<RankTrackingRow> {
  const id = device === "desktop" ? "desktopPosition" : "mobilePosition";
  return {
    id,
    accessorFn: (row) => row[device].position ?? undefined,
    header: ({ column }) => {
      const intl = useIntl();
      return (
        <SortableHeader
          column={column}
          label={intl.formatMessage({ id: "rank.table.column.position" })}
          id={id}
        />
      );
    },
    size: 120,
    cell: ({ row }) => <DeviceRankCell result={row.original[device]} />,
    sortUndefined: "last",
  };
}

function makeUrlColumn(
  device: "desktop" | "mobile",
  domain: string,
): ColumnDef<RankTrackingRow> {
  return {
    id: device === "desktop" ? "desktopUrl" : "mobileUrl",
    enableSorting: false,
    header: () => {
      const intl = useIntl();
      return (
        <span
          className="cursor-help font-medium whitespace-nowrap"
          title={intl.formatMessage({ id: HEADER_TOOLTIP_IDS.url })}
        >
          {intl.formatMessage({ id: "rank.table.column.url" })}
        </span>
      );
    },
    size: 240,
    cell: ({ row }) => (
      <DeviceUrlCell result={row.original[device]} domain={domain} />
    ),
  };
}

function makeSerpColumn(
  device: "desktop" | "mobile",
): ColumnDef<RankTrackingRow> {
  return {
    id: device === "desktop" ? "desktopSerp" : "mobileSerp",
    enableSorting: false,
    header: () => {
      const intl = useIntl();
      return (
        <span
          className="cursor-help font-medium whitespace-nowrap"
          title={intl.formatMessage({ id: HEADER_TOOLTIP_IDS.serp })}
        >
          {intl.formatMessage({ id: "rank.table.column.serpFeatures" })}
        </span>
      );
    },
    cell: ({ row }) => {
      const features = row.original[device].serpFeatures;
      if (features.length === 0) return null;
      return <SerpFeatureTags features={features} />;
    },
  };
}

/**
 * Search Console columns are only built once the overlay has resolved, and they
 * carry the source in their own header: a reader scanning this table must not
 * be able to mistake a 28-day average for the live position two columns left.
 */
function makeGscColumns(complete: boolean): ColumnDef<RankTrackingRow>[] {
  return [
    {
      id: "gscClicks",
      accessorFn: (row) => row.gsc?.clicks ?? undefined,
      header: ({ column }) => {
        const intl = useIntl();
        return (
          <SortableHeader
            column={column}
            label={intl.formatMessage({ id: "rank.table.column.gscClicks" })}
            id="gscClicks"
            align="right"
          />
        );
      },
      size: 100,
      meta: NUMERIC,
      cell: ({ row }) => (
        <GscCountCell value={row.original.gsc?.clicks} complete={complete} />
      ),
      sortUndefined: "last",
    },
    {
      id: "gscImpressions",
      accessorFn: (row) => row.gsc?.impressions ?? undefined,
      header: ({ column }) => {
        const intl = useIntl();
        return (
          <SortableHeader
            column={column}
            label={intl.formatMessage({
              id: "rank.table.column.gscImpressions",
            })}
            id="gscImpressions"
            align="right"
          />
        );
      },
      size: 100,
      meta: NUMERIC,
      cell: ({ row }) => (
        <GscCountCell
          value={row.original.gsc?.impressions}
          complete={complete}
        />
      ),
      sortUndefined: "last",
    },
    {
      id: "gscPosition",
      accessorFn: (row) => row.gsc?.position ?? undefined,
      header: ({ column }) => {
        const intl = useIntl();
        return (
          <SortableHeader
            column={column}
            label={intl.formatMessage({
              id: "rank.table.column.gscAvgPosition",
            })}
            id="gscPosition"
            align="right"
          />
        );
      },
      size: 110,
      meta: NUMERIC,
      cell: ({ row }) => (
        <GscPositionCell
          value={row.original.gsc?.position}
          complete={complete}
        />
      ),
      sortUndefined: "last",
    },
  ];
}

export function useRankTrackingColumns({
  showDesktop,
  showMobile,
  domain,
  selectAnchorRef,
  onKeywordClick,
  onSetPinned,
  gscComplete,
}: {
  showDesktop: boolean;
  showMobile: boolean;
  domain: string;
  selectAnchorRef: MutableRefObject<SelectionAnchor | null>;
  onKeywordClick: (row: RankTrackingRow) => void;
  onSetPinned: SetKeywordPinned;
  /** Null while the Search Console overlay is unavailable: no columns at all. */
  gscComplete: boolean | null;
}): ColumnDef<RankTrackingRow>[] {
  return useMemo(() => {
    const cols: ColumnDef<RankTrackingRow>[] = [
      pinnedColumn,
      makeSelectionColumn<RankTrackingRow>(selectAnchorRef),
      makeKeywordColumn(onKeywordClick, onSetPinned),
    ];
    if (showDesktop) {
      cols.push(makeDeviceColumn("desktop"));
      cols.push(makeUrlColumn("desktop", domain));
    }
    if (showMobile) {
      cols.push(makeDeviceColumn("mobile"));
      cols.push(makeUrlColumn("mobile", domain));
    }
    cols.push(volumeColumn, kdColumn, cpcColumn);
    if (gscComplete !== null) {
      cols.push(...makeGscColumns(gscComplete));
    }
    if (showDesktop) {
      cols.push(makeSerpColumn("desktop"));
    }
    if (showMobile) {
      cols.push(makeSerpColumn("mobile"));
    }
    return cols;
  }, [
    showDesktop,
    showMobile,
    domain,
    selectAnchorRef,
    onKeywordClick,
    onSetPinned,
    gscComplete,
  ]);
}
