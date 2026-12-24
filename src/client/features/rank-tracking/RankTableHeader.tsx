import { ArrowDown, ArrowUp } from "lucide-react";
import { useIntl } from "react-intl";
import { cn, focusRing } from "@/client/ui/lib/utils";

/** The alignment of a column of numbers. */
export const NUMERIC = {
  headerClassName: "text-right",
  cellClassName: "text-right tabular-nums",
} as const;

/** Column id -> the message id for its header tooltip. Desktop and mobile
 *  position share one id: the position column's meaning does not change with
 *  the device, only which device it is reporting on. */
export const HEADER_TOOLTIP_IDS: Record<string, string> = {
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
  align = "left",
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
  align?: "left" | "right";
}) {
  const intl = useIntl();
  const sorted = column.getIsSorted();
  const tooltipId = tooltipIdOverride ?? HEADER_TOOLTIP_IDS[id];
  return (
    <button
      type="button"
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-sm font-medium whitespace-nowrap transition-colors hover:text-foreground",
        focusRing,
        sorted && "text-foreground",
        // The arrow leads on the right-aligned columns, so the labels still end
        // where their numbers do.
        align === "right" && "flex-row-reverse",
      )}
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
