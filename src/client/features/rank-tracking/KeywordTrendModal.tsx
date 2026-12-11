import { useMemo, useState } from "react";
import { Copy, Download, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { Modal } from "@/client/components/Modal";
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
import { csvChange, DeviceRankCell } from "./RankTrackingTableParts";
import { googleSerpUrl } from "./googleSerpUrl";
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
    color: "#2563eb",
  },
  mobile: {
    messageId: "rank.charts.trendModal.deviceMobile",
    color: "#14b8a6",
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
    strokeDasharray: "4 3",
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
      if (p.position === null) {
        keys.add(`${parseRankTimestamp(p.checkedAt).getTime()}:${p.device}`);
      }
    }
    return keys;
  }, [points]);

  const historyRows = useMemo(() => buildHistoryRows(points), [points]);

  const exportRows = () =>
    historyRows.map((r) => [
      formatExportTimestamp(r.checkedAt),
      intl.formatMessage({ id: DEVICE_STYLE[r.device].messageId }),
      r.position ?? "",
      csvChange(r.position, r.previousPosition),
    ]);

  const handleCopy = () => {
    const headers = [
      intl.formatMessage({ id: "rank.charts.trendModal.colDateUtc" }),
      intl.formatMessage({ id: "rank.charts.trendModal.colDevice" }),
      intl.formatMessage({ id: "rank.charts.trendModal.colPosition" }),
      intl.formatMessage({ id: "rank.charts.trendModal.colChangeFull" }),
    ];
    void navigator.clipboard.writeText(buildCsv(headers, exportRows()));
    toast.success(
      intl.formatMessage({ id: "rank.charts.trendModal.copiedToast" }),
    );
    captureClientEvent("rank_tracking:keyword_trend_copy");
  };

  const handleExport = () => {
    const headers = [
      intl.formatMessage({ id: "rank.charts.trendModal.colDateUtc" }),
      intl.formatMessage({ id: "rank.charts.trendModal.colDevice" }),
      intl.formatMessage({ id: "rank.charts.trendModal.colPosition" }),
      intl.formatMessage({ id: "rank.charts.trendModal.colChangeFull" }),
    ];
    downloadCsv(
      `rank-history-${slugify(target.keyword)}.csv`,
      buildCsv(headers, exportRows()),
    );
    captureClientEvent("rank_tracking:keyword_trend_export");
  };

  return (
    <Modal
      onClose={onClose}
      labelledBy="keyword-trend-title"
      maxWidth="max-w-3xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="keyword-trend-title" className="text-lg font-semibold">
            {target.keyword}
          </h3>
          <p className="text-xs text-base-content/60">
            {intl.formatMessage(
              { id: "rank.charts.trendModal.subtitle" },
              { domain, location: LOCATIONS[locationCode] ?? "US" },
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            className="btn btn-outline btn-xs gap-1"
            href={googleSerpUrl(target.keyword, { locationCode, languageCode })}
            target="_blank"
            rel="noopener noreferrer"
            title={intl.formatMessage({
              id: "rank.charts.trendModal.openOnGoogleHint",
            })}
          >
            <ExternalLink className="size-3" />
            {intl.formatMessage({ id: "rank.charts.trendModal.openOnGoogle" })}
          </a>
          <TrendRangeToggle value={sinceDays} onChange={setSinceDays} />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-5 animate-spin text-base-content/50" />
        </div>
      ) : maxPerDevice <= 1 ? (
        <EmptyState count={maxPerDevice} />
      ) : (
        <>
          <RankTrendChart
            data={chartData}
            series={series}
            serpDepth={serpDepth}
            showBottomBand
            renderTooltip={(label, entries) => (
              <ChartTooltip
                label={label}
                entries={entries}
                bottomBandKeys={bottomBandKeys}
              />
            )}
          />

          <div className="flex items-center justify-end gap-2">
            <button className="btn btn-ghost btn-xs gap-1" onClick={handleCopy}>
              <Copy className="size-3.5" />
              {intl.formatMessage({ id: "rank.charts.trendModal.copy" })}
            </button>
            <button
              className="btn btn-ghost btn-xs gap-1"
              onClick={handleExport}
            >
              <Download className="size-3.5" />
              {intl.formatMessage({ id: "rank.charts.trendModal.exportCsv" })}
            </button>
          </div>

          <div className="max-h-64 overflow-auto rounded-lg border border-base-300">
            <table className="table table-sm">
              <thead className="sticky top-0 bg-base-100">
                <tr>
                  <th>
                    {intl.formatMessage({
                      id: "rank.charts.trendModal.colDate",
                    })}
                  </th>
                  {devices.length > 1 && (
                    <th>
                      {intl.formatMessage({
                        id: "rank.charts.trendModal.colDevice",
                      })}
                    </th>
                  )}
                  <th>
                    {intl.formatMessage({
                      id: "rank.charts.trendModal.colPosition",
                    })}
                  </th>
                  <th>
                    {intl.formatMessage({
                      id: "rank.charts.trendModal.colChangeShort",
                    })}
                  </th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((r, idx) => {
                  // No prior ranking to compare against (first check, or the
                  // previous check was unranked): show the lone position as a
                  // centered neutral pill so it doesn't look like a stray number
                  // next to the "before → after" rows.
                  const noPrevious =
                    r.position !== null && r.previousPosition === null;
                  return (
                    <tr key={`${r.device}-${r.checkedAt}-${idx}`}>
                      <td className="whitespace-nowrap text-xs">
                        {intl.formatDate(parseRankTimestamp(r.checkedAt), {
                          dateStyle: "medium",
                        })}
                      </td>
                      {devices.length > 1 && (
                        <td className="text-xs">
                          {intl.formatMessage({
                            id: DEVICE_STYLE[r.device].messageId,
                          })}
                        </td>
                      )}
                      <td>
                        {r.position === null ? (
                          <span
                            className="text-base-content/40 text-xs cursor-help underline decoration-dotted underline-offset-2"
                            title={intl.formatMessage({
                              id: "rank.charts.notFoundHint",
                            })}
                          >
                            {intl.formatMessage({ id: "rank.charts.notFound" })}
                          </span>
                        ) : (
                          <span className="font-mono text-sm">
                            {intl.formatNumber(r.position)}
                          </span>
                        )}
                      </td>
                      <td>
                        {noPrevious ? (
                          // Invisible placeholders matching the "before → after"
                          // layout so the lone pill lines up under the position
                          // badge column instead of floating.
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-6" aria-hidden />
                            <span aria-hidden className="opacity-0">
                              →
                            </span>
                            <span className="font-mono rounded bg-base-200 px-1.5 py-0.5 text-xs font-semibold text-base-content/70">
                              {intl.formatNumber(r.position!)}
                            </span>
                          </span>
                        ) : (
                          <DeviceRankCell
                            result={{
                              position: r.position,
                              previousPosition: r.previousPosition,
                              rankingUrl: null,
                              serpFeatures: [],
                              checkedAt: r.checkedAt,
                            }}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="flex justify-end">
        <button className="btn btn-ghost btn-sm" onClick={onClose}>
          {intl.formatMessage({ id: "rank.charts.trendModal.close" })}
        </button>
      </div>
    </Modal>
  );
}

function EmptyState({ count }: { count: number }) {
  const intl = useIntl();
  return (
    <div className="rounded-lg border border-dashed border-base-300 p-10 text-center text-sm text-base-content/60">
      {intl.formatMessage({
        id:
          count === 0
            ? "rank.charts.trendModal.empty.none"
            : "rank.charts.trendModal.empty.one",
      })}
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
    <div className="rounded-md border border-base-300 bg-base-100 px-3 py-2 shadow-sm space-y-0.5">
      <p className="text-xs text-base-content/60">
        {intl.formatDate(label, { dateStyle: "medium" })}
      </p>
      {entries.map((e) => {
        const device =
          e.dataKey === "desktop" || e.dataKey === "mobile"
            ? intl.formatMessage({ id: DEVICE_STYLE[e.dataKey].messageId })
            : String(e.dataKey ?? "");
        const inBottomBand = bottomBandKeys.has(`${label}:${e.dataKey}`);
        return (
          <p key={String(e.dataKey)} className="text-sm font-medium">
            {device}:{" "}
            {inBottomBand ? (
              <span className="text-base-content/60">
                {intl.formatMessage({ id: "rank.charts.notFound" })}
              </span>
            ) : (
              intl.formatNumber(e.value ?? 0)
            )}
          </p>
        );
      })}
    </div>
  );
}
