import { useMemo } from "react";
import { FormattedMessage, useIntl, type IntlShape } from "react-intl";
import { Chart } from "@/client/ui/chart/chart";
import type { BrandLookupResult } from "@/types/schemas/ai-search";

type Props = {
  result: BrandLookupResult;
};

/**
 * Month/year only, no day, pinned to UTC so the label never rolls to the
 * adjacent month for a reader west of Greenwich. Exported for its test: the
 * chart measures its box and draws nothing without a real browser.
 */
export function buildMentionTrendChartData(
  intl: IntlShape,
  monthlyVolume: BrandLookupResult["monthlyVolume"],
): Array<{ label: string; volume: number }> {
  return monthlyVolume.map((entry) => ({
    label: intl.formatDate(Date.UTC(entry.year, entry.month - 1, 1), {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }),
    volume: entry.volume ?? 0,
  }));
}

export function BrandLookupMentionTrendCard({ result }: Props) {
  const intl = useIntl();
  const chartData = useMemo(
    () => buildMentionTrendChartData(intl, result.monthlyVolume),
    [result.monthlyVolume, intl],
  );

  if (chartData.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
        <FormattedMessage id="aiBrandLookup.mentionTrend.empty" />
      </div>
    );
  }

  return (
    <Chart
      type="area"
      curve="smooth"
      fadeArea
      endDot
      height={230}
      x="label"
      label={intl.formatMessage({
        id: "aiBrandLookup.results.mentionTrend.title",
      })}
      data={chartData}
      series={[
        {
          key: "volume",
          label: intl.formatMessage({
            id: "aiBrandLookup.results.stat.mentions.label",
          }),
          color: "var(--color-primary)",
        },
      ]}
      format={(value) => intl.formatNumber(value)}
    />
  );
}
