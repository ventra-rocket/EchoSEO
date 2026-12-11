import {
  scheduleTimeFromConfig,
  wallClockAt,
  type RankScheduleTime,
} from "@/shared/rank-schedule";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

/** The run time as the config form edits it: always a full pick. */
export type ScheduleDraft = RankScheduleTime & { weekday: number };

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/**
 * What the run-time picker starts on. A config with a chosen time shows it in
 * its own zone. Older configs run at a fixed UTC time, so the picker shows
 * their next run on the browser's clock. A new tracker gets the same spread the
 * server picks without a choice: a random quarter hour between 04:00 and
 * 09:45 UTC, shown on the browser's clock.
 */
export function initialScheduleDraft(
  config: Pick<
    RankTrackingConfig,
    | "nextCheckAt"
    | "scheduleHour"
    | "scheduleMinute"
    | "scheduleWeekday"
    | "scheduleTimeZone"
  > | null,
  timeZone: string,
  now: number,
  random: () => number = Math.random,
): ScheduleDraft {
  const stored = config && scheduleTimeFromConfig(config);
  if (stored) {
    return {
      ...stored,
      weekday: stored.weekday ?? wallClockAt(now, stored.timeZone).weekday,
    };
  }
  let instant: number;
  if (config?.nextCheckAt) {
    instant = new Date(config.nextCheckAt).getTime();
  } else {
    const date = new Date(now);
    date.setUTCHours(
      4 + Math.floor(random() * 6),
      Math.floor(random() * 4) * 15,
      0,
      0,
    );
    instant = date.getTime();
  }
  const wall = wallClockAt(instant, timeZone);
  return {
    hour: wall.hour,
    minute: wall.minute,
    weekday: wall.weekday,
    timeZone,
  };
}

/**
 * Quarter-hour slots as minutes after midnight: the scheduler wakes every 15
 * minutes, so finer picks would only look precise. A stored odd minute stays
 * selectable.
 */
export function scheduleTimeSlots(current: number): number[] {
  const slots = Array.from({ length: 96 }, (_, index) => index * 15);
  if (!slots.includes(current)) {
    slots.push(current);
    slots.sort((a, b) => a - b);
  }
  return slots;
}
