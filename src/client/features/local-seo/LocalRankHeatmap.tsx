import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import type { LocalGridCell } from "@/server/features/local-seo/localRunGrid";
import { localRankBand, type LocalRankBand } from "@/shared/local-seo";

const BAND_CLASS: Record<LocalRankBand, string> = {
  top3: "bg-success text-success-content",
  top10: "bg-warning text-warning-content",
  top20: "bg-orange-400 text-black",
  none: "bg-error/80 text-error-content",
};

const LEGEND: { band: LocalRankBand; labelId: MessageId }[] = [
  { band: "top3", labelId: "localSeo.legend.top3" },
  { band: "top10", labelId: "localSeo.legend.top10" },
  { band: "top20", labelId: "localSeo.legend.top20" },
  { band: "none", labelId: "localSeo.legend.none" },
];

function cellClass(cell: LocalGridCell) {
  if (cell.status === "pending") return "bg-base-300 text-base-content/50";
  if (cell.status === "failed")
    return "bg-base-200 text-base-content/50 border border-dashed border-base-content/30";
  return BAND_CLASS[localRankBand(cell.rank)];
}

/**
 * The grid as square cells, north at the top, the business's rank in each.
 * Each cell is a button, so the grid reads and works from the keyboard and
 * a screen reader announces every point's rank, not only its color.
 */
export function LocalRankHeatmap({
  cells,
  gridSize,
  selected,
  onSelect,
}: {
  cells: LocalGridCell[];
  gridSize: number;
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
            ? intl.formatMessage({ id: "localSeo.cell.notFound" })
            : intl.formatMessage(
                { id: "localSeo.cell.rank" },
                { rank: cell.rank },
              );
    return `${position}: ${value}`;
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        role="grid"
        aria-label={intl.formatMessage({ id: "localSeo.heatmap.label" })}
        className="grid w-full max-w-md gap-1.5"
        style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
      >
        {cells.map((cell) => {
          const isSelected =
            selected?.row === cell.row && selected.col === cell.col;
          const isCenter = cell.row === middle && cell.col === middle;
          return (
            <button
              key={`${cell.row}-${cell.col}`}
              type="button"
              role="gridcell"
              aria-label={describe(cell)}
              aria-selected={isSelected}
              title={describe(cell)}
              onClick={() => onSelect(cell)}
              className={`aspect-square rounded-lg text-sm font-semibold transition sm:text-base ${cellClass(cell)} ${isSelected ? "ring-2 ring-primary ring-offset-2 ring-offset-base-100" : ""} ${isCenter ? "outline outline-2 outline-base-content/60" : ""}`}
            >
              {cell.status === "pending"
                ? "…"
                : cell.status === "failed"
                  ? "×"
                  : cell.rank == null
                    ? "–"
                    : cell.rank}
            </button>
          );
        })}
      </div>
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-base-content/70">
        {LEGEND.map(({ band, labelId }) => (
          <li key={band} className="flex items-center gap-1">
            <span
              className={`inline-block size-3 rounded ${BAND_CLASS[band]}`}
              aria-hidden
            />
            <FormattedMessage id={labelId} />
          </li>
        ))}
        <li className="flex items-center gap-1">
          <span
            className="inline-block size-3 rounded border border-dashed border-base-content/30 bg-base-200"
            aria-hidden
          />
          <FormattedMessage id="localSeo.legend.failed" />
        </li>
        <li className="flex items-center gap-1">
          <span
            className="inline-block size-3 rounded outline outline-2 outline-base-content/60"
            aria-hidden
          />
          <FormattedMessage id="localSeo.legend.center" />
        </li>
      </ul>
    </div>
  );
}
