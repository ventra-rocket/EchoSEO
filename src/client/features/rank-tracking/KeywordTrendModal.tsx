import { useMemo, useState } from "react";
import { Copy, Download, ExternalLink, LineChart } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { Button, buttonClass } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";
import { buildCsv, downloadCsv } from "@/client/lib/csv";
import { captureClientEvent } from "@/client/lib/posthog";
import { getRankKeywordHistory } from "@/serverFunctions/rank-tracking";
import {
  buildChartData,
  buildHistoryRows,
  deriveDevices,
  slugify,
} from "./keywordTrendData";
import { LOCATIONS } from "@/client/features/keywords/locations";
import { csvChange, NoValue, RankMove } from "./RankTrackingTableParts";
import { googleSerpUrl } from "./googleSerpUrl";
import { UnusualResultsMark } from "./UnreliableCheck";
import { formatExportTimestamp, parseRankTimestamp } from "./rankTimestamps";
import {
  RankTrendChart,
  TrendRangeToggle,
  type TrendSeries,
} from "./RankTrackingTrendChart";

const DEVICE_STYLE: Record<
  "desktop" | "mobile",
  { messageId: string; color: string }
> = {
  desktop: {
    messageId: "rank.charts.trendModal.deviceDesktop",
    color: "var(--color-info)",
  },
  mobile: {
    messageId: "rank.charts.trendModal.deviceMobile",
    color: "var(--color-primary)",
  },
};

export interface KeywordTrendTarget {
  trackingKeywordId: string;
  keyword: string;
}

export function KeywordTrendModal({
  target,
  projectId,
  configId,
  domain,
  locationCode,
  languageCode,
  serpDepth,
  onClose,
}: {
  target: KeywordTrendTarget;
  projectId: string;
  configId: string;
  domain: string;
  locationCode: number;
  languageCode: string;
  serpDepth: number;
  onClose: () => void;
}) {
  const [sinceDays, setSinceDays] = useState(730);
  const intl = useIntl();

  const { data: history, isLoading } = useQuery({
    queryKey: [
      "rankKeywordHistory",
      projectId,
      configId,
      target.trackingKeywordId,
      sinceDays,
    ],
    queryFn: () =>
      getRankKeywordHistory({
        data: {
          projectId,
          configId,
          trackingKeywordId: target.trackingKeywordId,
          sinceDays,
        },
      }),
  });

  const points = useMemo(() => history ?? [], [history]);
  const devices = useMemo(() => deriveDevices(points), [points]);

  // A single run yields one point per device, so for a both-devices config
  // `points.length` is 2 after one check. The trend only fills in once any one
  // device has 2+ checks, so gate the empty state on the per-device count.
  const maxPerDevice = useMemo(
    () =>
      devices.length === 0
        ? 0
        : Math.max(
            ...devices.map((d) => points.filter((p) => p.device === d).length),
          ),
    [points, devices],
  );

  const series: TrendSeries[] = devices.map((device) => ({
    dataKey: device,
    name: intl.formatMessage({ id: DEVICE_STYLE[device].messageId }),
    color: DEVICE_STYLE[device].color,
  }));

  const chartData = useMemo(
    () => buildChartData(points, serpDepth),
    [points, serpDepth],
  );

  // Keys ("<ts>:<device>") whose plotted point sits in the bottom band because
  // the real position was null — so the tooltip can say "Not found"
  // unambiguously even when a genuine position equals serpDepth.
  const bottomBandKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const p of points) {
      if (p.position === null && !p.suspect) {
        keys.add(`${parseRankTimestamp(p.checkedAt).getTime()}:${p.device}`);
      }
    }
    return keys;
  }, [points]);

  const historyRows = useMemo(() => buildHistoryRows(points), [points]);

  const historyCsv = () =>
    buildCsv(
      [
        intl.formatMessage({ id: "rank.charts.trendModal.colDateUtc" }),
        intl.formatMessage({ id: "rank.charts.trendModal.colDevice" }),
        intl.formatMessage({ id: "rank.charts.trendModal.colPosition" }),
        intl.formatMessage({ id: "rank.charts.trendModal.colChangeFull" }),
      ],
      historyRows.map((r) => [
        formatExportTimestamp(r.checkedAt),
        intl.formatMessage({ id: DEVICE_STYLE[r.device].messageId }),
        r.position ?? "",
        r.suspect ? "unreliable" : csvChange(r.position, r.previousPosition),
      ]),
    );

  const handleCopy = () => {
    void navigator.clipboard.writeText(historyCsv());
    toast.success(
      intl.formatMessage({ id: "rank.charts.trendModal.copiedToast" }),
    );
    captureClientEvent("rank_tracking:keyword_trend_copy");
  };

  const handleExport = () => {
    downloadCsv(`rank-history-${slugify(target.keyword)}.csv`, historyCsv());
    captureClientEvent("rank_tracking:keyword_trend_export");
  };

  return (
    <Dialog
      open
      sheet
      size="lg"
      className="sm:max-w-3xl"
      onOpenChange={onClose}
      title={target.keyword}
      description={intl.formatMessage(
        { id: "rank.charts.trendModal.subtitle" },
        { domain, location: LOCATIONS[locationCode] ?? "US" },
      )}
    >
      <div className="space-y-5 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TrendRangeToggle value={sinceDays} onChange={setSinceDays} />
          <a
            className={buttonClass("secondary", "sm")}
            href={googleSerpUrl(target.keyword, { locationCode, languageCode })}
            target="_blank"
            rel="noopener noreferrer"
            title={intl.formatMessage({
              id: "rank.charts.trendModal.openOnGoogleHint",
            })}
          >
            <ExternalLink aria-hidden />
            {intl.formatMessage({ id: "rank.charts.trendModal.openOnGoogle" })}
          </a>
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-label={intl.formatMessage({ id: "ui.loading" })}
            className="space-y-5"
          >
            <Skeleton className="h-60 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : maxPerDevice <= 1 ? (
          <Empty
            bordered
            icon={<LineChart />}
            title={intl.formatMessage({
              id:
                maxPerDevice === 0
                  ? "rank.charts.empty.none"
                  : "rank.charts.empty.one",
            })}
            description={intl.formatMessage({
              id:
                maxPerDevice === 0
                  ? "rank.charts.empty.noneBody"
                  : "rank.charts.empty.oneBody",
            })}
          />
        ) : (
          <>
            <RankTrendChart
              data={chartData}
              series={series}
              serpDepth={serpDepth}
              renderTooltip={(label, entries) => (
                <ChartTooltip
                  label={label}
                  entries={entries}
                  bottomBandKeys={bottomBandKeys}
                />
              )}
            />

            <div className="overflow-hidden rounded-xl border border-border">
              <div className="flex items-center justify-between gap-2 border-b border-border py-1.5 pr-1.5 pl-4">
                <h3 className="text-[13px] font-medium">
                  {intl.formatMessage({ id: "rank.charts.trendModal.checks" })}
                </h3>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Copy />}
                    onClick={handleCopy}
                  >
                    {intl.formatMessage({ id: "rank.charts.trendModal.copy" })}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Download />}
                    onClick={handleExport}
                  >
                    {intl.formatMessage({
                      id: "rank.charts.trendModal.exportCsv",
                    })}
                  </Button>
                </div>
              </div>
              <HistoryTable
                rows={historyRows}
                showDevice={devices.length > 1}
              />
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

function HistoryTable({
  rows,
  showDevice,
}: {
  rows: ReturnType<typeof buildHistoryRows>;
  showDevice: boolean;
}) {
  const intl = useIntl();
  return (
    <div className="max-h-64 overflow-auto">
      <table className="table table-sm [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4">
        <thead className="sticky top-0 z-10 bg-popover">
          <tr>
            <th>
              {intl.formatMessage({ id: "rank.charts.trendModal.colDate" })}
            </th>
            {showDevice && (
              <th>
                {intl.formatMessage({ id: "rank.charts.trendModal.colDevice" })}
              </th>
            )}
            <th className="text-right">
              {intl.formatMessage({ id: "rank.charts.trendModal.colPosition" })}
            </th>
            <th className="text-right">
              {intl.formatMessage({
                id: "rank.charts.trendModal.colChangeShort",
              })}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => (
            <tr key={`${r.device}-${r.checkedAt}-${idx}`}>
              <td className="whitespace-nowrap">
                {intl.formatDate(parseRankTimestamp(r.checkedAt), {
                  dateStyle: "medium",
                })}
              </td>
              {showDevice && (
                <td className="text-muted-foreground">
                  {intl.formatMessage({ id: DEVICE_STYLE[r.device].messageId })}
                </td>
              )}
              <td className="text-right font-medium tabular-nums">
                {r.suspect ? (
                  <UnusualResultsMark />
                ) : r.position === null ? (
                  <span
                    className="cursor-help font-normal text-muted-foreground underline decoration-dotted underline-offset-2"
                    title={intl.formatMessage({
                      id: "rank.charts.notFoundHint",
                    })}
                  >
                    {intl.formatMessage({ id: "rank.charts.notFound" })}
                  </span>
                ) : (
                  intl.formatNumber(r.position)
                )}
              </td>
              <td className="text-right">
                {r.previousPosition === null ||
                r.previousPosition === r.position ? (
                  <NoValue />
                ) : (
                  <RankMove {...r} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartTooltip({
  label,
  entries,
  bottomBandKeys,
}: {
  label: number;
  entries: Array<{ dataKey?: string | number; value: number | null }>;
  bottomBandKeys: Set<string>;
}) {
  const intl = useIntl();
  return (
    <div className="min-w-36 space-y-1 rounded-xl border border-border/80 bg-popover/95 px-3 py-2 text-[12.5px] text-popover-foreground tabular-nums shadow-[0_8px_24px_rgb(0_0_0/0.12)] backdrop-blur-md">
      <p className="text-muted-foreground">
        {intl.formatDate(label, { dateStyle: "medium" })}
      </p>
      {entries.map((e) => {
        const device =
          e.dataKey === "desktop" || e.dataKey === "mobile"
            ? DEVICE_STYLE[e.dataKey]
            : null;
        if (!device) return null;
        const inBottomBand = bottomBandKeys.has(`${label}:${e.dataKey}`);
        return (
          <p
            key={String(e.dataKey)}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: device.color }}
              />
              {intl.formatMessage({ id: device.messageId })}
            </span>
            {inBottomBand ? (
              <span className="text-muted-foreground">
                {intl.formatMessage({ id: "rank.charts.notFound" })}
              </span>
            ) : (
              <span className="font-semibold">
                {intl.formatNumber(e.value ?? 0)}
              </span>
            )}
          </p>
        );
      })}
    </div>
  );
}
