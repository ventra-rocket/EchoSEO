import { useMemo, useState } from "react";
import { ChartColumn } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Chart } from "@/client/ui/chart/chart";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";
import { getRankConfigTrend } from "@/serverFunctions/rank-tracking";
import { POSITION_BANDS } from "./positionBands";
import { parseRankTimestamp } from "./rankTimestamps";
import { formatDateTick, TrendRangeToggle } from "./RankTrackingTrendChart";

const CHART_HEIGHT = 220;
// One bar per check reads best until the bars get too thin to tell apart.
const MAX_BARS = 60;

export function RankTrackingOverview({
  device,
  projectId,
  configId,
}: {
  device: "desktop" | "mobile";
  projectId: string;
  configId: string;
}) {
  const [sinceDays, setSinceDays] = useState(730);
  const intl = useIntl();

  const { data: trend, isLoading } = useQuery({
    queryKey: ["rankConfigTrend", projectId, configId, device, sinceDays],
    queryFn: () =>
      getRankConfigTrend({
        data: { projectId, configId, device, sinceDays },
      }),
  });

  const chartData = useMemo(
    () =>
      (trend ?? []).map((point) => ({
        checkedAt: point.checkedAt,
        top3: point.top3,
        top4to10: point.top4to10,
        top11to20: point.top11to20,
        notRanking: point.notRanking,
        noReliableData: point.noReliableData,
      })),
    [trend],
  );
  const hasUnreliable = chartData.some((point) => point.noReliableData > 0);
  const title = intl.formatMessage({ id: "rank.charts.overview.title" });

  return (
    <Section
      title={title}
      description={intl.formatMessage({
        id: "rank.charts.overview.description",
      })}
      actions={<TrendRangeToggle value={sinceDays} onChange={setSinceDays} />}
    >
      {isLoading ? (
        <Skeleton className="h-55 w-full rounded-xl" />
      ) : chartData.length <= 1 ? (
        <Empty
          bordered
          size="sm"
          icon={<ChartColumn />}
          title={intl.formatMessage({
            id:
              chartData.length === 0
                ? "rank.charts.empty.none"
                : "rank.charts.empty.one",
          })}
          description={intl.formatMessage({
            id:
              chartData.length === 0
                ? "rank.charts.empty.noneBody"
                : "rank.charts.empty.oneBody",
          })}
        />
      ) : (
        <>
          <Chart
            type={chartData.length > MAX_BARS ? "area" : "bar"}
            stacked
            height={CHART_HEIGHT}
            x="checkedAt"
            label={title}
            data={chartData}
            series={POSITION_BANDS.filter(
              (band) => band.key !== "noReliableData" || hasUnreliable,
            ).map((band) => ({
              key: band.key,
              label: intl.formatMessage({ id: band.messageId }),
              color: band.color,
            }))}
            format={(value) => intl.formatNumber(value)}
            formatX={(checkedAt) =>
              formatDateTick(intl, parseRankTimestamp(checkedAt))
            }
          />
          {hasUnreliable && (
            <p className="mt-3 text-[13px] text-pretty text-muted-foreground">
              {intl.formatMessage({
                id: "rank.charts.band.noReliableDataHint",
              })}
            </p>
          )}
        </>
      )}
    </Section>
  );
}
