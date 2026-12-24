import { Fragment, type ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Badge } from "@/client/ui/badge";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { parseRankTimestamp } from "./rankTimestamps";
import { marketLabel } from "./RankTrackingMarketFields";
import { ScheduleRunTimeSuffix } from "./ScheduleTimeField";

export const DEVICE_SUMMARY_IDS: Record<
  RankTrackingConfig["devices"],
  MessageId
> = {
  both: "rank.config.device.both",
  desktop: "rank.config.device.desktop",
  mobile: "rank.config.device.mobile",
};

export const SCHEDULE_SUMMARY_IDS: Record<
  RankTrackingConfig["scheduleInterval"],
  MessageId
> = {
  daily: "rank.config.schedule.daily",
  weekly: "rank.config.schedule.weekly",
  monthly: "rank.config.schedule.monthly",
  manual: "rank.config.schedule.manual",
};

/** "Weekly on Monday at 09:00", and whether that schedule is only a setting. */
export function ScheduleSummary({
  config,
}: {
  config: Pick<
    RankTrackingConfig,
    | "scheduleInterval"
    | "scheduledEnabled"
    | "scheduleHour"
    | "scheduleMinute"
    | "scheduleWeekday"
    | "scheduleTimeZone"
  >;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span>
        <FormattedMessage id={SCHEDULE_SUMMARY_IDS[config.scheduleInterval]} />
        <ScheduleRunTimeSuffix config={config} />
      </span>
      {/* An interval alone doesn't run anything: the cron reads the separate
          opt-in. */}
      {config.scheduleInterval !== "manual" && !config.scheduledEnabled && (
        <Badge size="sm">
          <FormattedMessage id="rank.config.summary.paused" />
        </Badge>
      )}
    </span>
  );
}

/** What one tracker follows, how often, and what a check costs, in one line. */
export function TrackerSummaryLine({
  config,
  lastCheckedAt,
  costUsd,
}: {
  config: RankTrackingConfig;
  lastCheckedAt: string | undefined;
  /** Null when there is nothing to check yet. */
  costUsd: number | null;
}) {
  const intl = useIntl();
  const devices = intl.formatMessage({
    id: DEVICE_SUMMARY_IDS[config.devices],
  });
  const parts: { key: string; content: ReactNode }[] = [
    { key: "market", content: marketLabel(config) },
    {
      key: "devices",
      content:
        config.devices === "desktop" ? (
          devices
        ) : (
          // Mobile results often differ from desktop, and Search Console
          // averages both, so say so where the device is named.
          <span
            className="cursor-help underline decoration-dotted underline-offset-2"
            title={intl.formatMessage({
              id: "rank.config.detail.mobileDeviceHint",
            })}
          >
            {devices}
          </span>
        ),
    },
    { key: "schedule", content: <ScheduleSummary config={config} /> },
  ];
  if (lastCheckedAt) {
    parts.push({
      key: "lastCheck",
      content: (
        <FormattedMessage
          id="rank.config.summary.lastCheck"
          values={{
            date: intl.formatDate(parseRankTimestamp(lastCheckedAt), {
              dateStyle: "medium",
            }),
          }}
        />
      ),
    });
  }
  if (costUsd !== null) {
    parts.push({
      key: "cost",
      content: (
        <FormattedMessage
          id="rank.config.detail.costPerCheck"
          values={{
            amount: intl.formatNumber(costUsd, {
              style: "currency",
              currency: "USD",
            }),
          }}
        />
      ),
    });
  }
  return parts.map((part, index) => (
    <Fragment key={part.key}>
      {index > 0 && " · "}
      {part.content}
    </Fragment>
  ));
}
