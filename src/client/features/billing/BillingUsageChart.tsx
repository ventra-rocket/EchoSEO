import { useAggregateEvents } from "autumn-js/react";
import { ChartColumn } from "lucide-react";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Chart } from "@/client/ui/chart/chart";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";
import {
  AUTUMN_SEO_DATA_BALANCE_FEATURE_ID,
  AUTUMN_SEO_DATA_TOPUP_BALANCE_FEATURE_ID,
  autumnSeoDataCreditsToUsd,
} from "@/shared/billing";

const BILLING_USAGE_FEATURE_IDS: string[] = [
  AUTUMN_SEO_DATA_BALANCE_FEATURE_ID,
  AUTUMN_SEO_DATA_TOPUP_BALANCE_FEATURE_ID,
];

export function BillingUsageChart() {
  const intl = useIntl();
  const eventsQuery = useAggregateEvents({
    featureId: BILLING_USAGE_FEATURE_IDS,
    range: "30d",
    binSize: "day",
  });

  const chartData = (eventsQuery.list ?? []).map((row) => ({
    date: String(row.period),
    credits: autumnSeoDataCreditsToUsd(
      BILLING_USAGE_FEATURE_IDS.reduce(
        (sum, featureId) => sum + (row.values?.[featureId] ?? 0),
        0,
      ),
    ),
  }));

  const totalSpend = chartData.reduce((sum, d) => sum + d.credits, 0);
  const title = intl.formatMessage({ id: "billingPlans.usage.title" });

  return (
    <Section
      title={title}
      description={intl.formatMessage({ id: "billingPlans.usage.last30Days" })}
      actions={
        <span className="text-xl font-semibold tracking-tight tabular-nums">
          {intl.formatNumber(totalSpend, {
            style: "currency",
            currency: "USD",
          })}
        </span>
      }
    >
      {eventsQuery.isLoading ? (
        <Skeleton className="h-50 w-full rounded-xl" />
      ) : chartData.length === 0 ? (
        <Empty
          size="sm"
          icon={<ChartColumn />}
          title={intl.formatMessage({ id: "billingPlans.usage.noneRecorded" })}
        />
      ) : (
        <Chart
          type="bar"
          height={200}
          x="date"
          label={title}
          data={chartData}
          series={[
            { key: "credits", label: title, color: "var(--color-primary)" },
          ]}
          formatX={(period) =>
            intl.formatDate(Number(period), { month: "short", day: "numeric" })
          }
          format={(value) =>
            intl.formatNumber(value, {
              style: "currency",
              currency: "USD",
              minimumFractionDigits: value % 1 === 0 ? 0 : 2,
              maximumFractionDigits: 2,
            })
          }
        />
      )}
    </Section>
  );
}
