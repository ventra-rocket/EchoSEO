import { useCallback, useRef, useState, type ReactNode } from "react";
import { type IntlShape, useIntl } from "react-intl";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import { SegmentedControl } from "@/client/ui/segmented-control";

export interface TrendSeries {
  /** key into each data row holding the position value (1 = best, serpDepth = bottom band) */
  dataKey: string;
  name: string;
  color: string;
}

interface TooltipEntry {
  dataKey?: string | number;
  value: number | null;
}

/** Narrowed shape of a recharts tooltip payload entry (typed `any` upstream). */
interface RechartsPayloadEntry {
  dataKey?: string | number;
  value?: number | string | null;
}

const TICK = { fontSize: 11, fill: "var(--color-muted-foreground)" };
const HEIGHT = 224;
const QUARTERS = [0.25, 0.5, 0.75, 1];

/**
 * Inverted-axis line chart of one keyword's position. The Y axis is reversed so
 * #1 is pinned at the top and an improving line moves up, which the kit's Chart
 * cannot draw. The very bottom of the plot (= serpDepth) is a muted "not found"
 * band; callers plot null positions at `serpDepth` so a drop reads as the line
 * dipping into the band rather than a silent gap.
 */
export function RankTrendChart({
  data,
  series,
  serpDepth,
  renderTooltip,
}: {
  data: Array<Record<string, unknown>>;
  series: TrendSeries[];
  serpDepth: number;
  renderTooltip: (label: number, entries: TooltipEntry[]) => ReactNode;
}) {
  const { containerRef, width: chartWidth } = useChartWidth();
  const intl = useIntl();

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>{intl.formatMessage({ id: "rank.charts.trend.axisLabel" })}</span>
        {series.length > 1 && (
          <span className="flex items-center gap-4">
            {series.map((line) => (
              <span
                key={line.dataKey}
                className="inline-flex items-center gap-1.5"
              >
                <span
                  aria-hidden
                  className="h-0.5 w-3.5 rounded-full"
                  style={{ backgroundColor: line.color }}
                />
                {line.name}
              </span>
            ))}
          </span>
        )}
      </div>
      <div
        ref={containerRef}
        className="w-full min-w-0"
        style={{ height: HEIGHT }}
      >
        {chartWidth > 0 ? (
          <LineChart
            width={chartWidth}
            height={HEIGHT}
            data={data}
            margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid stroke="var(--color-border)" vertical={false} />
            <ReferenceArea
              y1={serpDepth - 0.5}
              y2={serpDepth}
              fill="currentColor"
              fillOpacity={0.06}
              ifOverflow="extendDomain"
            />
            <XAxis
              dataKey="checkedAt"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(value: number) => formatDateTick(intl, value)}
              tick={TICK}
              tickLine={false}
              axisLine={false}
              minTickGap={32}
            />
            <YAxis
              reversed
              domain={[1, serpDepth]}
              // Position 1 is the axis' end, so it is always labelled.
              ticks={[1, ...QUARTERS.map((q) => Math.round(serpDepth * q))]}
              interval={0}
              tick={TICK}
              tickLine={false}
              axisLine={false}
              width={32}
            />
            <Tooltip
              content={(props: TooltipContentProps<number, string>) => {
                const { active, payload, label } = props;
                if (!active || !payload?.length || typeof label !== "number") {
                  return null;
                }
                const entries: TooltipEntry[] = payload.map(
                  (p: RechartsPayloadEntry) => ({
                    dataKey: p.dataKey,
                    value: typeof p.value === "number" ? p.value : null,
                  }),
                );
                return renderTooltip(label, entries);
              }}
              cursor={{
                stroke: "var(--color-muted-foreground)",
                strokeDasharray: "3 3",
                strokeOpacity: 0.5,
              }}
            />
            {series.map((s) => (
              <Line
                key={s.dataKey}
                type="monotone"
                dataKey={s.dataKey}
                name={s.name}
                stroke={s.color}
                strokeWidth={2}
                dot={{ r: 2.5, strokeWidth: 0, fill: s.color }}
                activeDot={{ r: 4, stroke: "var(--color-card)" }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        ) : null}
      </div>
    </div>
  );
}

export function formatDateTick(
  intl: IntlShape,
  value: Date | number | string,
): string {
  return intl.formatDate(value, { month: "short", day: "numeric" });
}

/** Responsive chart width via ResizeObserver — recharts needs an explicit px
 * width. Uses a callback ref so it measures whenever the chart node mounts,
 * including after a loading state (an effect-on-mount would miss that and leave
 * the width stuck at 0). */
function useChartWidth() {
  const [width, setWidth] = useState(0);
  const observerRef = useRef<ResizeObserver | null>(null);

  const containerRef = useCallback((el: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    observerRef.current = observer;
  }, []);

  return { containerRef, width };
}

/** 30d / 90d / All range toggle shared by the modal and overview charts. */
const TREND_RANGES = [
  { id: "rank.charts.range.thirtyDays", sinceDays: 30 },
  { id: "rank.charts.range.ninetyDays", sinceDays: 90 },
  { id: "rank.charts.range.all", sinceDays: 730 },
] as const;

export function TrendRangeToggle({
  value,
  onChange,
}: {
  value: number;
  onChange: (sinceDays: number) => void;
}) {
  const intl = useIntl();
  return (
    <SegmentedControl
      size="sm"
      aria-label={intl.formatMessage({ id: "rank.charts.range.label" })}
      options={TREND_RANGES.map((range) => ({
        value: String(range.sinceDays),
        label: intl.formatMessage({ id: range.id }),
      }))}
      value={String(value)}
      onValueChange={(next) => onChange(Number(next))}
    />
  );
}
