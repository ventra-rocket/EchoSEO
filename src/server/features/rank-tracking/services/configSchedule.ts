import { AppError } from "@/server/lib/errors";
import {
  computeNextCheckAt,
  isScheduledRankTrackingInterval,
} from "@/shared/rank-tracking";
import {
  scheduleTimeFromConfig,
  scheduleTimeToColumns,
  type RankScheduleTime,
  type ScheduleColumns,
} from "@/shared/rank-schedule";
import type {
  RankCheckScheduleTime,
  RankTrackingConfig,
} from "@/types/schemas/rank-tracking";

type Interval = RankTrackingConfig["scheduleInterval"];

type ScheduleWrite = {
  scheduleInterval: Interval;
  nextCheckAt: string | null;
} & Partial<ScheduleColumns>;

function toScheduleTime(
  interval: Interval,
  picked: RankCheckScheduleTime,
): RankScheduleTime {
  if (!isScheduledRankTrackingInterval(interval)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "A run time needs a daily, weekly, or monthly schedule",
    );
  }
  return {
    hour: picked.hour,
    minute: picked.minute,
    weekday: picked.weekday ?? null,
    timeZone: picked.timeZone,
  };
}

function nextCheckFor(
  interval: Interval,
  time: RankScheduleTime | null,
): string | null {
  if (!isScheduledRankTrackingInterval(interval)) return null;
  // Without a weekday a weekly pick would quietly repeat on whatever day
  // today is.
  if (interval === "weekly" && time && time.weekday === null) {
    throw new AppError(
      "VALIDATION_ERROR",
      "A weekly run time needs a day of the week",
    );
  }
  return computeNextCheckAt(interval, null, time);
}

/**
 * Schedule columns for a new (or re-added) tracker. No pick keeps the old
 * behaviour: a random time between 04:00 and 10:00 UTC.
 */
export function scheduleForNewConfig(
  interval: Interval,
  picked: RankCheckScheduleTime | undefined,
): ScheduleWrite {
  const time = picked ? toScheduleTime(interval, picked) : null;
  return {
    scheduleInterval: interval,
    nextCheckAt: nextCheckFor(interval, time),
    ...scheduleTimeToColumns(time),
  };
}

/**
 * Schedule columns for an edit, or null when the schedule did not change. The
 * config form resends the interval on every save, so the next run only moves
 * when the interval or the run time really changed (or a scheduled config has
 * no next run yet) — editing devices must not reshuffle the run time.
 */
export function scheduleForUpdate(
  existing: RankTrackingConfig,
  interval: Interval | undefined,
  picked: RankCheckScheduleTime | undefined,
): ScheduleWrite | null {
  const nextInterval = interval ?? existing.scheduleInterval;
  const changed =
    picked !== undefined ||
    nextInterval !== existing.scheduleInterval ||
    (isScheduledRankTrackingInterval(nextInterval) && !existing.nextCheckAt);
  if (!changed) return null;

  if (picked) {
    const time = toScheduleTime(nextInterval, picked);
    return {
      scheduleInterval: nextInterval,
      nextCheckAt: nextCheckFor(nextInterval, time),
      ...scheduleTimeToColumns(time),
    };
  }
  // A stored pick survives switching interval (and back from manual).
  return {
    scheduleInterval: nextInterval,
    nextCheckAt: nextCheckFor(nextInterval, scheduleTimeFromConfig(existing)),
  };
}
