import { useState } from "react";
import { useIntl } from "react-intl";
import { DeltaBadge } from "@/client/components/StatStrip";
import {
  formatCount,
  formatCtr,
  formatPosition,
  type Report,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import type { MessageId } from "@/client/i18n/messages";
import { Chart } from "@/client/ui/chart/chart";
import { cn } from "@/client/ui/lib/utils";
import { addDays, daysBetween } from "@/shared/utc-date";

type Metric = "clicks" | "impressions" | "ctr" | "position";

const METRICS: { key: Metric; labelId: MessageId }[] = [
  { key: "clicks", labelId: "searchPerf.metric.clicks" },
  { key: "impressions", labelId: "searchPerf.metric.impressions" },
  { key: "ctr", labelId: "searchPerf.metric.ctr" },
  { key: "position", labelId: "searchPerf.metric.avgPosition" },
];

/**
 * The period's totals, and the picked one per day against the period before.
 * Discover and Google News have no position.
 */
export function SearchTrend({
  report,
  showPosition,
}: {
  report: Report;
  showPosition: boolean;
}) {
  const intl = useIntl();
  const [picked, setPicked] = useState<Metric>("clicks");
  const metric = picked === "position" && !showPosition ? "clicks" : picked;
  const { totals, prevTotals, range } = report;

  const day = (date: string, options: Intl.DateTimeFormatOptions) =>
    intl.formatDate(date, { ...options, timeZone: "UTC" });
  const deltaTitle = intl.formatMessage(
    { id: "searchPerf.totals.deltaTitle" },
    {
      prevStart: day(range.prevStartDate, { dateStyle: "medium" }),
      prevEnd: day(range.prevEndDate, { dateStyle: "medium" }),
    },
  );
  const format = (key: Metric, value: number) =>
    key === "ctr"
      ? formatCtr(intl, value)
      : key === "position"
        ? formatPosition(intl, value)
        : formatCount(intl, value);

  const metrics = METRICS.filter(
    ({ key }) => showPosition || key !== "position",
  );
  const metricLabel = intl.formatMessage({
    id:
      METRICS.find(({ key }) => key === metric)?.labelId ?? METRICS[0].labelId,
  });

  const data = dailyPairs(report, metric);

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div
        className={cn(
          "grid grid-cols-2 gap-px border-b border-border bg-border",
          metrics.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
        )}
      >
        {metrics.map(({ key, labelId }, index) => {
          const label = intl.formatMessage({ id: labelId });
          const delta = changeOf(key, totals[key], prevTotals[key]);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={key === metric}
              title={intl.formatMessage(
                { id: "searchPerf.trend.pick" },
                { metric: label },
              )}
              onClick={() => setPicked(key)}
              className={cn(
                "relative bg-card px-5 py-4 text-left outline-none transition-colors hover:bg-[color-mix(in_srgb,var(--color-muted)_60%,var(--color-card))] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
                // The active metric carries the line's colour.
                "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary after:opacity-0 after:transition-opacity aria-pressed:after:opacity-100",
                metrics.length === 3 &&
                  index === 2 &&
                  "col-span-2 lg:col-span-1",
              )}
            >
              <span className="block truncate text-[13px] text-muted-foreground">
                {label}
              </span>
              <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="text-[1.625rem] leading-tight font-semibold tracking-tight tabular-nums">
                  {totals.impressions === 0 && key === "position"
                    ? "–"
                    : format(key, totals[key])}
                </span>
                {delta ? (
                  <DeltaBadge
                    title={deltaTitle}
                    improved={delta.improved}
                    text={intl.formatNumber(delta.value, {
                      signDisplay: "always",
                      maximumFractionDigits: 1,
                      ...(key === "position" ? {} : { style: "percent" }),
                    })}
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <div className="px-3 pt-5 pb-4 sm:px-5">
        <Chart
          type="line"
          curve="smooth"
          endDot
          height={260}
          x="date"
          label={intl.formatMessage(
            { id: "searchPerf.trend.title" },
            { metric: metricLabel },
          )}
          data={data}
          // From zero, so a small dip does not look like a collapse.
          domain={metric === "position" ? undefined : [0, highest(data)]}
          series={[
            {
              key: "current",
              label: intl.formatMessage({ id: "searchPerf.trend.current" }),
              color: "var(--color-primary)",
            },
            {
              key: "previous",
              label: intl.formatMessage({ id: "searchPerf.trend.previous" }),
              color: "var(--color-muted-foreground)",
              dashed: true,
            },
          ]}
          format={(value) => format(metric, value)}
          formatX={(date) => day(date, { day: "numeric", month: "short" })}
        />
      </div>
    </section>
  );
}

/** Position is better when it falls, so its change is turned round. */
function changeOf(metric: Metric, current: number, previous: number) {
  if (previous <= 0 || (metric === "position" && current <= 0)) return null;
  const value =
    metric === "position"
      ? previous - current
      : (current - previous) / previous;
  return { value, improved: value >= 0 };
}

/**
 * Both periods on one axis, day by day. A day Google returned no row for had no
 * impressions: that is zero clicks, but no CTR and no position.
 */
function dailyPairs({ daily, prevDaily, range }: Report, metric: Metric) {
  const current = new Map(daily.map((row) => [row.key, row]));
  const previous = new Map(prevDaily.map((row) => [row.key, row]));
  // Days Google has not published yet stay empty instead of falling to zero.
  const lastDay = daily.reduce(
    (last, row) => (row.key > last ? row.key : last),
    "",
  );
  const valueOn = (rows: typeof current, date: string) => {
    const row = rows.get(date);
    if (metric === "clicks" || metric === "impressions")
      return row?.[metric] ?? 0;
    if (!row || row.impressions === 0) return null;
    // Google reports 0 where it has no position.
    return metric === "position" && row.position === 0 ? null : row[metric];
  };
  const days = daysBetween(range.startDate, range.endDate) + 1;
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(range.startDate, index);
    return {
      date,
      current: date <= lastDay ? valueOn(current, date) : null,
      previous: valueOn(previous, addDays(range.prevStartDate, index)),
    };
  });
}

function highest(data: ReturnType<typeof dailyPairs>): number {
  return Math.max(
    ...data.map((day) => Math.max(day.current ?? 0, day.previous ?? 0)),
    // A period with nothing in it still needs an axis.
    Number.MIN_VALUE,
  );
}
