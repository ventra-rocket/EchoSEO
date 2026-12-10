import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import { getRankConfigTrend } from "@/serverFunctions/rank-tracking";
import {
  formatDateTick,
  TrendRangeToggle,
  useChartWidth,
} from "./RankTrackingTrendChart";
import { parseRankTimestamp } from "./rankTimestamps";
import type { MessageId } from "@/client/i18n/messages";

type Bucket = {
  key: "top3" | "top4to10" | "top11to20" | "notRanking" | "notChecked";
  messageId: MessageId;
  color: string;
  hintId?: MessageId;
};

const BUCKETS: readonly Bucket[] = [
  { key: "top3", messageId: "rank.charts.band.top3", color: "#16a34a" },
  { key: "top4to10", messageId: "rank.charts.band.top4to10", color: "#2563eb" },
  {
    key: "top11to20",
    messageId: "rank.charts.band.top11to20",
    color: "#f59e0b",
  },
  {
    key: "notRanking",
    messageId: "rank.charts.band.notRanking",
    color: "#6b7280",
  },
  // Missing data, not a ranking: a lighter fill so it doesn't read as lost
  // positions.
  {
    key: "notChecked",
    messageId: "rank.charts.band.notChecked",
    color: "#d1d5db",
    hintId: "rank.charts.band.notCheckedHint",
  },
];

/** Narrowed recharts tooltip payload entry (typed `any` upstream). */
interface PayloadEntry {
  dataKey?: string | number;
  value?: number | string | null;
}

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

  const { data: trend, isLoading: trendLoading } = useQuery({
    queryKey: ["rankConfigTrend", projectId, configId, device, sinceDays],
    queryFn: () =>
      getRankConfigTrend({
        data: { projectId, configId, device, sinceDays },
      }),
  });

  const chartData = useMemo(
    () =>
      (trend ?? []).map((p) => ({
        checkedAt: parseRankTimestamp(p.checkedAt).getTime(),
        top3: p.top3,
        top4to10: p.top4to10,
        top11to20: p.top11to20,
        notRanking: p.notRanking,
        notChecked: p.notChecked,
      })),
    [trend],
  );

  const { containerRef, width } = useChartWidth();

  return (
    <div className="px-4 pt-4 pb-4">
      <div className="rounded-lg border border-base-300 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">
            {intl.formatMessage({ id: "rank.charts.overview.title" })}
          </span>
          <TrendRangeToggle value={sinceDays} onChange={setSinceDays} />
        </div>

        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {BUCKETS.map((b) => (
            <span
              key={b.key}
              className={`inline-flex items-center gap-1 text-[11px] text-base-content/60${b.hintId ? " cursor-help underline decoration-dotted underline-offset-2" : ""}`}
              title={
                b.hintId ? intl.formatMessage({ id: b.hintId }) : undefined
              }
            >
              <span
                className="size-2 rounded-sm"
                style={{ backgroundColor: b.color }}
              />
              {intl.formatMessage({ id: b.messageId })}
            </span>
          ))}
        </div>

        {trendLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="size-4 animate-spin text-base-content/50" />
          </div>
        ) : chartData.length <= 1 ? (
          <div className="rounded-lg border border-dashed border-base-300 p-8 text-center text-xs text-base-content/60">
            {intl.formatMessage({
              id:
                chartData.length === 0
                  ? "rank.charts.overview.empty.none"
                  : "rank.charts.overview.empty.one",
            })}
          </div>
        ) : (
          <div
            ref={containerRef}
            className="w-full min-w-0"
            style={{ height: 220 }}
          >
            {width > 0 ? (
              <AreaChart
                width={width}
                height={220}
                data={chartData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="currentColor"
                  opacity={0.1}
                  vertical={false}
                />
                <XAxis
                  dataKey="checkedAt"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={(value: number) => formatDateTick(intl, value)}
                  tick={{ fontSize: 10, fill: "#888" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={32}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#888" }}
                  tickLine={false}
                  axisLine={false}
                  width={28}
                />
                <Tooltip
                  content={(props: TooltipContentProps<number, string>) => {
                    const { active, payload, label } = props;
                    if (
                      !active ||
                      !payload?.length ||
                      typeof label !== "number"
                    ) {
                      return null;
                    }
                    const byKey = new Map(
                      payload.map((p: PayloadEntry) => [
                        String(p.dataKey),
                        typeof p.value === "number" ? p.value : 0,
                      ]),
                    );
                    return <DistributionTooltip label={label} byKey={byKey} />;
                  }}
                  cursor={{ stroke: "rgba(150,150,150,0.3)" }}
                />
                {BUCKETS.map((b) => (
                  <Area
                    key={b.key}
                    type="monotone"
                    dataKey={b.key}
                    name={intl.formatMessage({ id: b.messageId })}
                    stackId="positions"
                    stroke={b.color}
                    fill={b.color}
                    fillOpacity={0.7}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function DistributionTooltip({
  label,
  byKey,
}: {
  label: number;
  byKey: Map<string, number>;
}) {
  const intl = useIntl();
  return (
    <div className="rounded-md border border-base-300 bg-base-100 px-3 py-2 shadow-sm space-y-0.5">
      <p className="text-xs text-base-content/60">
        {intl.formatDate(label, { dateStyle: "medium" })}
      </p>
      {BUCKETS.map((b) => (
        <p key={b.key} className="text-xs flex items-center gap-1.5">
          <span
            className="size-2 rounded-sm"
            style={{ backgroundColor: b.color }}
          />
          <span className="text-base-content/60">
            {intl.formatMessage({ id: b.messageId })}:
          </span>
          <span className="font-medium tabular-nums">
            {intl.formatNumber(byKey.get(b.key) ?? 0)}
          </span>
        </p>
      ))}
    </div>
  );
}
