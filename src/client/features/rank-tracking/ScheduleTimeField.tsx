import { FormattedMessage, useIntl } from "react-intl";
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
    <div className="mt-3 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">
          <FormattedMessage id="rank.config.runTime.label" />
        </span>
        {schedule === "weekly" && (
          <select
            className="select select-bordered select-sm w-auto"
            aria-label={intl.formatMessage({ id: "rank.config.runTime.day" })}
            value={draft.weekday}
            onChange={(e) =>
              onChange({ ...draft, weekday: Number(e.target.value) })
            }
          >
            {[1, 2, 3, 4, 5, 6, 0].map((weekday) => (
              <option key={weekday} value={weekday}>
                {intl.formatDate(SUNDAY_UTC + weekday * 86_400_000, {
                  weekday: "long",
                  timeZone: "UTC",
                })}
              </option>
            ))}
          </select>
        )}
        {schedule === "monthly" && (
          <span className="text-sm text-base-content/70">
            <FormattedMessage id="rank.config.runTime.lastDayOfMonth" />
          </span>
        )}
        <select
          className="select select-bordered select-sm w-auto"
          aria-label={intl.formatMessage({ id: "rank.config.runTime.time" })}
          value={minutes}
          onChange={(e) => {
            const value = Number(e.target.value);
            onChange({
              ...draft,
              hour: Math.floor(value / 60),
              minute: value % 60,
            });
          }}
        >
          {scheduleTimeSlots(minutes).map((slot) => (
            <option key={slot} value={slot}>
              {intl.formatTime(SUNDAY_UTC + slot * 60_000, {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "UTC",
              })}
            </option>
          ))}
        </select>
        <span className="text-xs text-base-content/60">
          {draft.timeZone.replaceAll("_", " ")}
        </span>
      </div>
      <div className="text-xs text-base-content/50">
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
      </div>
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
