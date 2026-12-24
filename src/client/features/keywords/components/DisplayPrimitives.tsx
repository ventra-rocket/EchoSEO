import { ArrowDown, ArrowUp } from "lucide-react";
import { createPortal } from "react-dom";
import { useIntl } from "react-intl";
import { sortBy } from "remeda";
import { Chart } from "@/client/ui/chart/chart";
import { cn, focusRing } from "@/client/ui/lib/utils";
import type { MonthlySearch } from "@/types/keywords";
import { FloatingTooltip, useFloatingTooltip } from "./FloatingTooltip";

export type SortField =
  | "keyword"
  | "searchVolume"
  | "cpc"
  | "competition"
  | "keywordDifficulty";
export type SortDir = "asc" | "desc";

/** Marks a label that explains itself on hover or focus. */
const HELP_UNDERLINE =
  "underline decoration-muted-foreground/40 decoration-dotted underline-offset-4";

export function HeaderHelpLabel({
  label,
  helpText,
  delayMs = 150,
}: {
  label: string;
  helpText: string;
  delayMs?: number;
}) {
  const tooltip = useFloatingTooltip<HTMLSpanElement>({ delayMs });

  return (
    <span
      ref={tooltip.triggerRef}
      className="relative inline-flex items-center"
      onMouseEnter={tooltip.scheduleOpen}
      onMouseLeave={tooltip.close}
      onFocus={tooltip.scheduleOpen}
      onBlur={tooltip.close}
      onKeyDown={(e) => {
        if (e.key === "Escape") tooltip.close();
      }}
      aria-describedby={tooltip.isOpen ? tooltip.tooltipId : undefined}
    >
      <span className={HELP_UNDERLINE}>{label}</span>
      {tooltip.isOpen && typeof document !== "undefined"
        ? createPortal(
            <FloatingTooltip id={tooltip.tooltipId} position={tooltip.position}>
              {helpText}
            </FloatingTooltip>,
            document.body,
          )
        : null}
    </span>
  );
}

/** A keyword's monthly searches, the last twelve months Google has. */
export function AreaTrendChart({ trend }: { trend: MonthlySearch[] }) {
  const intl = useIntl();
  if (trend.length === 0) return null;
  const last12 = sortBy(trend, (item) => item.year * 100 + item.month).slice(
    -12,
  );

  return (
    <Chart
      type="area"
      curve="smooth"
      fadeArea
      endDot
      height={190}
      x="month"
      label={intl.formatMessage({ id: "keywordUi.trendChart.ariaLabel" })}
      data={last12.map((item) => ({
        month: `${item.year}-${String(item.month).padStart(2, "0")}-01`,
        searchVolume: item.searchVolume,
      }))}
      series={[
        {
          key: "searchVolume",
          label: intl.formatMessage({ id: "keywordUi.trendChart.seriesName" }),
          color: "var(--color-primary)",
        },
      ]}
      format={(value) =>
        intl.formatNumber(value, {
          notation: "compact",
          maximumSignificantDigits: 3,
        })
      }
      // A month, not an instant: pinned to UTC so it cannot shift by timezone.
      formatX={(month) =>
        intl.formatDate(month, {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        })
      }
    />
  );
}

export function SortHeader({
  label,
  helpText,
  field,
  current,
  dir,
  onToggle,
  className,
}: {
  label: string;
  helpText?: string;
  field: SortField;
  current: SortField;
  dir: SortDir;
  onToggle: (f: SortField) => void;
  className?: string;
}) {
  const isActive = field === current;
  const tooltip = useFloatingTooltip<HTMLButtonElement>({
    enabled: !!helpText,
  });

  return (
    <button
      ref={tooltip.triggerRef}
      type="button"
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-sm font-medium transition-colors select-none hover:text-foreground",
        focusRing,
        isActive && "text-foreground",
        className,
      )}
      onClick={() => onToggle(field)}
      onMouseEnter={tooltip.scheduleOpen}
      onMouseLeave={tooltip.close}
      onFocus={tooltip.scheduleOpen}
      onBlur={tooltip.close}
      onKeyDown={(e) => {
        if (e.key === "Escape") tooltip.close();
      }}
      aria-describedby={
        tooltip.isOpen && helpText ? tooltip.tooltipId : undefined
      }
    >
      <span className={helpText ? HELP_UNDERLINE : undefined}>{label}</span>
      {isActive &&
        (dir === "asc" ? (
          <ArrowUp className="size-3" />
        ) : (
          <ArrowDown className="size-3" />
        ))}
      {tooltip.isOpen && helpText && typeof document !== "undefined"
        ? createPortal(
            <FloatingTooltip id={tooltip.tooltipId} position={tooltip.position}>
              {helpText}
            </FloatingTooltip>,
            document.body,
          )
        : null}
    </button>
  );
}
