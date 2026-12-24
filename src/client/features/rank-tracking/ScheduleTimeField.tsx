import { FormattedMessage, useIntl } from "react-intl";
import { Select } from "@/client/ui/select";
import {
  nextScheduledRun,
  scheduleTimeFromConfig,
} from "@/shared/rank-schedule";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { scheduleTimeSlots, type ScheduleDraft } from "./scheduleTime";

// 2023-01-01 was a Sunday, so day `n` of that week is weekday `n`.
const SUNDAY_UTC = Date.UTC(2023, 0, 1);

/**
 * Day of week (weekly) and time of day scheduled checks run at, in the zone
 * the time was picked in. Shows when the next check would run.
 */
export function ScheduleTimeField({
  schedule,
  draft,
  onChange,
}: {
  schedule: Exclude<RankTrackingConfig["scheduleInterval"], "manual">;
  draft: ScheduleDraft;
  onChange: (draft: ScheduleDraft) => void;
}) {
  const intl = useIntl();
  const minutes = draft.hour * 60 + draft.minute;
  const nextRun = nextScheduledRun(schedule, draft, Date.now());

  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span>
          <FormattedMessage id="rank.config.runTime.label" />
        </span>
        {schedule === "weekly" && (
          <Select
            className="w-auto"
            aria-label={intl.formatMessage({ id: "rank.config.runTime.day" })}
            value={String(draft.weekday)}
            onChange={(e) =>
              onChange({ ...draft, weekday: Number(e.target.value) })
            }
            options={[1, 2, 3, 4, 5, 6, 0].map((weekday) => ({
              value: String(weekday),
              label: intl.formatDate(SUNDAY_UTC + weekday * 86_400_000, {
                weekday: "long",
                timeZone: "UTC",
              }),
            }))}
          />
        )}
        {schedule === "monthly" && (
          <span className="text-muted-foreground">
            <FormattedMessage id="rank.config.runTime.lastDayOfMonth" />
          </span>
        )}
        <Select
          className="w-auto"
          aria-label={intl.formatMessage({ id: "rank.config.runTime.time" })}
          value={String(minutes)}
          onChange={(e) => {
            const value = Number(e.target.value);
            onChange({
              ...draft,
              hour: Math.floor(value / 60),
              minute: value % 60,
            });
          }}
          options={scheduleTimeSlots(minutes).map((slot) => ({
            value: String(slot),
            label: intl.formatTime(SUNDAY_UTC + slot * 60_000, {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "UTC",
            }),
          }))}
        />
        <span className="text-xs text-muted-foreground">
          {draft.timeZone.replaceAll("_", " ")}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        <FormattedMessage
          id="rank.config.runTime.nextRun"
          values={{
            date: intl.formatDate(nextRun, {
              weekday: "short",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: draft.timeZone,
            }),
          }}
        />
      </p>
    </div>
  );
}

/**
 * " · Monday 09:00" after a schedule summary, for a config with a chosen run
 * time. Configs without one run at a random early-UTC time and show nothing.
 */
export function ScheduleRunTimeSuffix({
  config,
}: {
  config: Pick<
    RankTrackingConfig,
    | "scheduleInterval"
    | "scheduleHour"
    | "scheduleMinute"
    | "scheduleWeekday"
    | "scheduleTimeZone"
  >;
}) {
  const intl = useIntl();
  const time = scheduleTimeFromConfig(config);
  if (!time || config.scheduleInterval === "manual") return null;
  const clock = intl.formatTime(
    SUNDAY_UTC + (time.hour * 60 + time.minute) * 60_000,
    { hour: "2-digit", minute: "2-digit", timeZone: "UTC" },
  );
  const day =
    config.scheduleInterval === "weekly" && time.weekday !== null
      ? intl.formatDate(SUNDAY_UTC + time.weekday * 86_400_000, {
          weekday: "long",
          timeZone: "UTC",
        })
      : null;
  return (
    <span title={time.timeZone.replaceAll("_", " ")}>
      <FormattedMessage
        id={
          day
            ? "rank.config.summary.runTimeWeekly"
            : "rank.config.summary.runTime"
        }
        values={{ day, time: clock }}
      />
    </span>
  );
}
