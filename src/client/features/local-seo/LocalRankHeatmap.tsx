import type { ReactNode } from "react";
import { MapPin, Navigation2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { cn, focusRing } from "@/client/ui/lib/utils";
import type { LocalGridCell } from "@/server/features/local-seo/localRunGrid";
import { localRankBand, type LocalRankBand } from "@/shared/local-seo";

/** Solid where the business is listed, a faint red where it is not. */
const BAND_CLASS: Record<LocalRankBand, string> = {
  top3: "bg-emerald-700 text-white dark:bg-emerald-600",
  top10: "bg-amber-400 text-amber-950 dark:bg-amber-500",
  below10: "bg-orange-500 text-orange-950",
  none: "bg-red-100 text-red-700 dark:bg-red-900/70 dark:text-red-200",
};
const FAILED_CLASS =
  "border border-dashed border-foreground/35 bg-card text-muted-foreground";

/** `from` is the band's best rank, so a band no search reached is left out. */
const LEGEND: { band: LocalRankBand; from: number; labelId: MessageId }[] = [
  { band: "top3", from: 1, labelId: "localSeo.legend.top3" },
  { band: "top10", from: 4, labelId: "localSeo.legend.top10" },
  { band: "below10", from: 11, labelId: "localSeo.legend.below10" },
  { band: "none", from: 0, labelId: "localSeo.legend.none" },
];

/** Keeps the points close to one size whatever the grid. */
const GRID_WIDTH: Record<number, string> = {
  3: "max-w-64",
  5: "max-w-md",
  7: "max-w-xl",
};

export function localCellClass(cell: Pick<LocalGridCell, "status" | "rank">) {
  if (cell.status === "pending")
    return "bg-card text-muted-foreground motion-safe:animate-pulse";
  if (cell.status === "failed") return FAILED_CLASS;
  return BAND_CLASS[localRankBand(cell.rank)];
}

export function localCellText(cell: Pick<LocalGridCell, "status" | "rank">) {
  if (cell.status === "pending") return "…";
  if (cell.status === "failed") return "×";
  return cell.rank ?? "–";
}

/**
 * The ground the points lie on: north up, a line through every row and column
 * of points, and the distance the grid covers underneath.
 */
export function LocalGridGround({
  gridSize,
  span,
  children,
}: {
  gridSize: number;
  /** The distance from the first to the last point, already formatted. */
  span: string;
  children: ReactNode;
}) {
  const cell = `${100 / gridSize}%`;
  const middle = `${50 / (gridSize - 1)}%`;
  const line =
    "color-mix(in srgb, var(--color-foreground) 10%, transparent) 1px, transparent 1px";
  return (
    <div className="relative rounded-xl bg-muted/60 px-3 pt-11 pb-5 sm:px-8">
      <span className="absolute top-3 right-3 flex items-center gap-1 text-xs font-medium text-muted-foreground">
        <Navigation2 className="size-3.5" aria-hidden />
        <FormattedMessage id="localSeo.heatmap.north" />
      </span>
      <div className={cn("mx-auto w-full", GRID_WIDTH[gridSize])}>
        <div
          style={{
            backgroundImage: `linear-gradient(to right, ${line}), linear-gradient(to bottom, ${line})`,
            backgroundSize: `${cell} 100%, 100% ${cell}`,
            backgroundPosition: `${middle} 0, 0 ${middle}`,
          }}
        >
          {children}
        </div>
        <div
          className="mt-3 flex items-center gap-2 text-xs text-muted-foreground tabular-nums"
          style={{ marginInline: `${50 / gridSize}%` }}
        >
          <span className="h-2 flex-1 border-b border-l border-foreground/25" />
          {span}
          <span className="h-2 flex-1 border-r border-b border-foreground/25" />
        </div>
      </div>
    </div>
  );
}

/**
 * The grid as round points, north at the top, the business's rank in each.
 * Each point is a button, so the grid reads and works from the keyboard and
 * a screen reader announces every point's rank, not only its color.
 */
export function LocalRankHeatmap({
  cells,
  gridSize,
  span,
  resultsMax,
  selected,
  onSelect,
}: {
  cells: LocalGridCell[];
  gridSize: number;
  span: string;
  /** Most listings any point returned; null before the first one. */
  resultsMax: number | null;
  selected: { row: number; col: number } | null;
  onSelect: (cell: LocalGridCell) => void;
}) {
  const intl = useIntl();
  const middle = (gridSize - 1) / 2;

  const describe = (cell: LocalGridCell) => {
    const position = intl.formatMessage(
      { id: "localSeo.cell.position" },
      { row: cell.row + 1, col: cell.col + 1 },
    );
    const value =
      cell.status === "pending"
        ? intl.formatMessage({ id: "localSeo.cell.pending" })
        : cell.status === "failed"
          ? intl.formatMessage({ id: "localSeo.cell.failed" })
          : cell.rank == null
            ? intl.formatMessage(
                { id: "localSeo.cell.notFound" },
                { count: cell.resultsCount ?? 0 },
              )
            : intl.formatMessage(
                { id: "localSeo.cell.rank" },
                { rank: cell.rank },
              );
    return `${position}: ${value}`;
  };

  return (
    <div className="space-y-4">
      <LocalGridGround gridSize={gridSize} span={span}>
        <div
          role="grid"
          aria-label={intl.formatMessage({ id: "localSeo.heatmap.label" })}
        >
          {Array.from({ length: gridSize }, (_, row) => (
            <div key={row} role="row" className="flex">
              {cells
                .filter((cell) => cell.row === row)
                .map((cell) => {
                  const isSelected =
                    selected?.row === cell.row && selected.col === cell.col;
                  const isCenter = cell.row === middle && cell.col === middle;
                  return (
                    <div
                      key={cell.col}
                      className="aspect-square min-w-0 flex-1 p-[1.6%]"
                    >
                      <button
                        type="button"
                        role="gridcell"
                        aria-label={describe(cell)}
                        aria-selected={isSelected}
                        title={describe(cell)}
                        onClick={() => onSelect(cell)}
                        className={cn(
                          "relative grid size-full cursor-pointer place-items-center rounded-full text-sm font-semibold tabular-nums shadow-xs transition-[scale,box-shadow] duration-(--su-dur-fast) ease-(--su-ease-out) hover:scale-105 motion-reduce:transition-none sm:text-lg",
                          focusRing,
                          localCellClass(cell),
                          isSelected &&
                            "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                        )}
                      >
                        {localCellText(cell)}
                        {isCenter ? <CenterMark className="absolute" /> : null}
                      </button>
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
      </LocalGridGround>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {LEGEND.filter(({ from }) => from <= (resultsMax ?? 0)).map(
          ({ band, labelId }) => (
            <li key={band} className="flex items-center gap-1.5">
              <span
                className={cn("size-3 rounded-full", BAND_CLASS[band])}
                aria-hidden
              />
              <FormattedMessage id={labelId} />
            </li>
          ),
        )}
        {cells.some((cell) => cell.status === "failed") ? (
          <li className="flex items-center gap-1.5">
            <span
              className={cn("size-3 rounded-full", FAILED_CLASS)}
              aria-hidden
            />
            <FormattedMessage id="localSeo.legend.failed" />
          </li>
        ) : null}
        <li className="flex items-center gap-1.5">
          <CenterMark />
          <FormattedMessage id="localSeo.legend.center" />
        </li>
      </ul>
    </div>
  );
}

function CenterMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "-top-1 -right-1 grid size-4.5 place-items-center rounded-full bg-foreground text-background [&_svg]:size-3",
        className,
      )}
    >
      <MapPin />
    </span>
  );
}
