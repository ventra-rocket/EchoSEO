import { useIntl, type IntlShape } from "react-intl";
import { Chart } from "@/client/ui/chart/chart";
import type { BacklinksOverviewData } from "./backlinksPageTypes";
import { parseDisplayDate } from "./backlinksPageUtils";

// History has one row per month; the trend also ends on today.
const MONTH = { month: "short", year: "2-digit" } as const;
const DAY = { day: "numeric", ...MONTH } as const;

/** Two scales: a site has far fewer linking domains than links. */
export function BacklinksTrendChart({
  data,
}: {
  data: BacklinksOverviewData["trends"];
}) {
  const intl = useIntl();
  return (
    <Chart
      type="line"
      curve="smooth"
      endDot
      height={220}
      x="date"
      label={intl.formatMessage({
        id: "backlinksOverview.chart.trendAriaLabel",
      })}
      data={data}
      series={[
        {
          key: "backlinks",
          label: intl.formatMessage({
            id: "backlinksOverview.chart.legend.backlinks",
          }),
          color: "var(--color-primary)",
        },
        {
          key: "referringDomains",
          label: intl.formatMessage({
            id: "backlinksOverview.chart.legend.referringDomains",
          }),
          color: "var(--color-info)",
          axis: "right",
        },
      ]}
      format={(value) => formatValue(intl, value)}
      formatX={(date) => formatDate(intl, date, DAY)}
      empty={intl.formatMessage({ id: "backlinksOverview.chart.empty" })}
    />
  );
}

export function BacklinksNewLostChart({
  data,
}: {
  data: BacklinksOverviewData["newLostTrends"];
}) {
  const intl = useIntl();
  return (
    <Chart
      type="bar"
      height={220}
      x="date"
      label={intl.formatMessage({
        id: "backlinksOverview.chart.newLostAriaLabel",
      })}
      data={data}
      series={[
        {
          key: "newBacklinks",
          label: intl.formatMessage({
            id: "backlinksOverview.chart.legend.newBacklinks",
          }),
          color: "var(--color-primary)",
        },
        {
          key: "lostBacklinks",
          label: intl.formatMessage({
            id: "backlinksOverview.chart.legend.lostBacklinks",
          }),
          color: "var(--color-error)",
        },
      ]}
      format={(value) => formatValue(intl, value)}
      formatX={(date) => formatDate(intl, date, MONTH)}
      empty={intl.formatMessage({ id: "backlinksOverview.chart.empty" })}
    />
  );
}

/** Short enough for the axis; the numbers above the charts are exact. */
function formatValue(intl: IntlShape, value: number) {
  return intl.formatNumber(value, {
    notation: value >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  });
}

function formatDate(
  intl: IntlShape,
  value: string,
  options: typeof MONTH | typeof DAY,
) {
  const parsed = parseDisplayDate(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return intl.formatDate(parsed, options);
}
