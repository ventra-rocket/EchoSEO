import { useMemo, type MutableRefObject } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useIntl } from "react-intl";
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
  SerpFeatureTags,
  VolumeCell,
} from "./RankTrackingTableParts";
import type { SelectionAnchor } from "@/client/components/table/tableSelection";
import {
  PinButton,
  pinnedColumn,
  type SetKeywordPinned,
} from "./rankTrackingPins";

/** Column id -> the message id for its header tooltip. Desktop and mobile
 *  position share one id: the position column's meaning does not change with
 *  the device, only which device it is reporting on. */
const HEADER_TOOLTIP_IDS: Record<string, string> = {
  keyword: "rank.table.tooltip.keyword",
  volume: "rank.table.tooltip.volume",
  kd: "rank.table.tooltip.kd",
  cpc: "rank.table.tooltip.cpc",
  desktopPosition: "rank.table.tooltip.position",
  mobilePosition: "rank.table.tooltip.position",
  url: "rank.table.tooltip.url",
  serp: "rank.table.tooltip.serpFeatures",
  gscClicks: "rank.table.tooltip.gscClicks",
  gscImpressions: "rank.table.tooltip.gscImpressions",
  gscPosition: "rank.table.tooltip.gscAvgPosition",
};

export function SortableHeader({
  column,
  label,
  id,
  tooltipId: tooltipIdOverride,
}: {
  column: {
    getIsSorted: () => false | "asc" | "desc";
    getToggleSortingHandler: () => ((event: unknown) => void) | undefined;
  };
  label: string;
  id: string;
  /**
   * A message **id**, not a formatted string — named `tooltipId` because the
   * first caller passed `intl.formatMessage(...)` into it and react-intl then
   * looked up a Vietnamese sentence as an id, throwing
   * `MissingTranslationError` on every render while the UI looked correct: the
   * missing-id fallback returns the id, which happened to be the finished
   * translation. Nothing about the `string` type could catch that; the name
   * can. Unset falls back to `HEADER_TOOLTIP_IDS[id]`.
   */
  tooltipId?: string;
}) {
  const intl = useIntl();
  const sorted = column.getIsSorted();
  const tooltipId = tooltipIdOverride ?? HEADER_TOOLTIP_IDS[id];
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-xs uppercase tracking-wide font-medium text-base-content/60 transition-colors hover:text-base-content"
      onClick={column.getToggleSortingHandler()}
      title={tooltipId ? intl.formatMessage({ id: tooltipId }) : undefined}
      aria-label={intl.formatMessage(
        { id: "rank.table.column.sortByAriaLabel" },
        { label },
      )}
      aria-pressed={!!sorted}
    >
      {label}
      {sorted === "asc" ? (
        <ArrowUp className="size-3 shrink-0" />
      ) : sorted === "desc" ? (
        <ArrowDown className="size-3 shrink-0" />
      ) : null}
    </button>
  );
}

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
      />
    );
  },
  size: 90,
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
      />
    );
  },
  size: 70,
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
      />
    );
  },
  size: 80,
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
        <div className="flex items-center gap-1.5">
          <PinButton row={row.original} onSetPinned={onSetPinned} />
          <button
            type="button"
            className="font-medium text-left link link-hover decoration-dotted underline-offset-2"
            onClick={() => onKeywordClick(row.original)}
            title={intl.formatMessage({
              id: "rank.table.column.viewPositionHistory",
            })}
          >
            {row.original.keyword}
          </button>
          {row.original.matchCase && (
            <span
              className="badge badge-xs cursor-help bg-base-300 border-0 text-base-content/70"
              title={intl.formatMessage({
                id: "rank.table.matchCaseBadgeHint",
              })}
            >
              {intl.formatMessage({ id: "rank.table.matchCaseBadge" })}
            </span>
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
    maxSize: 140,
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
          className="text-xs uppercase tracking-wide font-medium text-base-content/60 cursor-help"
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
          className="text-xs uppercase tracking-wide font-medium text-base-content/60 cursor-help"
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
          />
        );
      },
      size: 100,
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
          />
        );
      },
      size: 100,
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
          />
        );
      },
      size: 110,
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
