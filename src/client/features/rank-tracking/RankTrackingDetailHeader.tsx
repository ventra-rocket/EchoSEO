import { Monitor, Plus, Settings, Smartphone } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { SegmentedToggle } from "@/client/components/SegmentedToggle";
import type { MessageId } from "@/client/i18n/messages";
import type {
  ComparePeriod,
  RankTrackingConfig,
} from "@/types/schemas/rank-tracking";
import { parseRankTimestamp } from "./rankTimestamps";
import { marketLabel } from "./RankTrackingMarketFields";
import { ScheduleRunTimeSuffix } from "./ScheduleTimeField";

const COMPARE_PERIODS: Record<string, true> = {
  "1d": true,
  "7d": true,
  "30d": true,
  "90d": true,
};
function isComparePeriod(v: string): v is ComparePeriod {
  return COMPARE_PERIODS[v];
}

// The compact "location · devices · schedule" summary line (here and in
// RankTrackingDomainList) needs the same device/schedule wording the config
// form uses, just shorter — "Desktop" rather than "Desktop only". Duplicated
// in both files rather than shared: the lookup itself is trivial, and the
// actual translations live once in the catalog, so there is nothing to drift.
const DEVICE_SUMMARY_IDS: Record<RankTrackingConfig["devices"], MessageId> = {
  both: "rank.config.device.both",
  desktop: "rank.config.device.desktop",
  mobile: "rank.config.device.mobile",
};

const SCHEDULE_SUMMARY_IDS: Record<
  RankTrackingConfig["scheduleInterval"],
  MessageId
> = {
  daily: "rank.config.schedule.daily",
  weekly: "rank.config.schedule.weekly",
  monthly: "rank.config.schedule.monthly",
  manual: "rank.config.schedule.manual",
};

export function RankTrackingDetailHeader({
  config,
  run,
  costEstimate,
  hasBothDevices,
  activeDevice,
  onActiveDeviceChange,
  comparePeriod,
  onComparePeriodChange,
  onEdit,
  onToggleAddKeywords,
}: {
  config: RankTrackingConfig;
  run: { lastCheckedAt: string } | null | undefined;
  costEstimate: { keywordCount: number; costUsd: number } | undefined;
  hasBothDevices: boolean;
  activeDevice: "desktop" | "mobile";
  onActiveDeviceChange: (v: "desktop" | "mobile") => void;
  comparePeriod: ComparePeriod;
  onComparePeriodChange: (v: ComparePeriod) => void;
  onEdit: () => void;
  onToggleAddKeywords: () => void;
}) {
  const intl = useIntl();
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 px-4 pt-4 pb-3">
      <div>
        <h2 className="text-lg font-semibold">{config.domain}</h2>
        <p className="text-xs text-base-content/60">
          {marketLabel(config)} &middot;{" "}
          {config.devices === "desktop" ? (
            intl.formatMessage({ id: DEVICE_SUMMARY_IDS[config.devices] })
          ) : (
            // Mobile results often differ from desktop, and Search Console
            // averages both — say so where the device is named.
            <span
              className="cursor-help underline decoration-dotted underline-offset-2"
              title={intl.formatMessage({
                id: "rank.config.detail.mobileDeviceHint",
              })}
            >
              {intl.formatMessage({ id: DEVICE_SUMMARY_IDS[config.devices] })}
            </span>
          )}{" "}
          &middot;{" "}
          {intl.formatMessage({
            id: SCHEDULE_SUMMARY_IDS[config.scheduleInterval],
          })}
          <ScheduleRunTimeSuffix config={config} />
          {/* An interval alone doesn't run anything — the cron reads the
              separate opt-in. Say when the schedule is only a setting. */}
          {config.scheduleInterval !== "manual" && !config.scheduledEnabled && (
            <FormattedMessage id="rank.config.summary.paused" />
          )}
          {run && (
            <FormattedMessage
              id="rank.config.summary.lastRunSuffix"
              values={{
                date: intl.formatDate(parseRankTimestamp(run.lastCheckedAt), {
                  dateStyle: "medium",
                }),
              }}
            />
          )}
          {costEstimate && costEstimate.keywordCount > 0 && (
            <FormattedMessage
              id="rank.config.detail.costPerCheck"
              values={{
                amount: intl.formatNumber(costEstimate.costUsd, {
                  style: "currency",
                  currency: "USD",
                }),
              }}
            />
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {hasBothDevices && (
          <SegmentedToggle
            items={[
              {
                value: "desktop" as const,
                icon: <Monitor className="size-3.5" />,
                label: intl.formatMessage({
                  id: "rank.config.device.desktop",
                }),
              },
              {
                value: "mobile" as const,
                icon: <Smartphone className="size-3.5" />,
                label: intl.formatMessage({ id: "rank.config.device.mobile" }),
              },
            ]}
            value={activeDevice}
            onChange={onActiveDeviceChange}
          />
        )}
        <select
          className="select select-bordered select-sm text-xs w-auto"
          title={intl.formatMessage({
            id: "rank.config.detail.comparePeriod.title",
          })}
          value={comparePeriod}
          onChange={(e) => {
            if (isComparePeriod(e.target.value))
              onComparePeriodChange(e.target.value);
          }}
        >
          <option value="1d">
            {intl.formatMessage({ id: "rank.config.detail.comparePeriod.1d" })}
          </option>
          <option value="7d">
            {intl.formatMessage({ id: "rank.config.detail.comparePeriod.7d" })}
          </option>
          <option value="30d">
            {intl.formatMessage({
              id: "rank.config.detail.comparePeriod.30d",
            })}
          </option>
          <option value="90d">
            {intl.formatMessage({
              id: "rank.config.detail.comparePeriod.90d",
            })}
          </option>
        </select>
        <div className="hidden sm:block h-6 w-px bg-base-300" />
        <button className="btn btn-outline btn-sm gap-1" onClick={onEdit}>
          <Settings className="size-3.5" />
          <FormattedMessage id="rank.config.detail.configure" />
        </button>
        <button
          className="btn btn-primary btn-sm gap-1"
          onClick={onToggleAddKeywords}
        >
          <Plus className="size-3.5" />
          <FormattedMessage id="rank.config.detail.addKeywords" />
        </button>
      </div>
    </div>
  );
}
