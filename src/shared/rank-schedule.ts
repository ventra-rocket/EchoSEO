/**
 * Wall-clock schedules for rank checks: "weekly on Monday at 09:00 in
 * Asia/Ho_Chi_Minh". Every next run is computed from the wall clock in the
 * chosen zone, so the run stays at 09:00 local across daylight-saving changes
 * instead of drifting an hour with a fixed UTC anchor.
 */

type RankScheduleInterval = "daily" | "weekly" | "monthly";

export type RankScheduleTime = {
  hour: number;
  minute: number;
  /** 0 = Sunday. Required by weekly schedules, ignored by the others. */
  weekday: number | null;
  /** IANA timezone the hour, minute and weekday are in. */
  timeZone: string;
};

/** The rank_tracking_configs columns a schedule pick is stored in. */
export type ScheduleColumns = {
  scheduleHour: number | null;
  scheduleMinute: number | null;
  scheduleWeekday: number | null;
  scheduleTimeZone: string | null;
};

/** The stored pick, or null for a config that runs at its random UTC anchor. */
export function scheduleTimeFromConfig(
  config: ScheduleColumns,
): RankScheduleTime | null {
  if (config.scheduleHour == null || !config.scheduleTimeZone) return null;
  return {
    hour: config.scheduleHour,
    minute: config.scheduleMinute ?? 0,
    weekday: config.scheduleWeekday,
    timeZone: config.scheduleTimeZone,
  };
}

export function scheduleTimeToColumns(
  time: RankScheduleTime | null,
): ScheduleColumns {
  return {
    scheduleHour: time?.hour ?? null,
    scheduleMinute: time?.minute ?? null,
    scheduleWeekday: time?.weekday ?? null,
    scheduleTimeZone: time?.timeZone ?? null,
  };
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    return (
      new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions()
        .timeZone !== ""
    );
  } catch {
    return false;
  }
}

type WallClock = {
  year: number;
  /** 0-based, like Date. */
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The wall clock in `timeZone` at instant `ts`. */
export function wallClockAt(ts: number, timeZone: string): WallClock {
  const parts = formatterFor(timeZone).formatToParts(ts);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const year = part("year");
  const month = part("month") - 1;
  const day = part("day");
  return {
    year,
    month,
    day,
    hour: part("hour"),
    minute: part("minute"),
    weekday: new Date(Date.UTC(year, month, day)).getUTCDay(),
  };
}

/** Zone offset at `ts` in ms (wall clock minus UTC), to the minute. */
function offsetAt(ts: number, timeZone: string): number {
  const wall = wallClockAt(ts, timeZone);
  const wallAsUtc = Date.UTC(
    wall.year,
    wall.month,
    wall.day,
    wall.hour,
    wall.minute,
  );
  return wallAsUtc - (ts - (((ts % 60_000) + 60_000) % 60_000));
}

/**
 * The instant a wall-clock time happens in `timeZone`. A time the clocks skip
 * (02:30 on a spring-forward night) runs at the same distance past the jump,
 * 03:30; a time that happens twice (01:30 on a fall-back night) runs at its
 * first occurrence. `day` may overflow the month, as with Date.UTC.
 */
export function zonedTimeToUtc(
  date: { year: number; month: number; day: number },
  time: Pick<RankScheduleTime, "hour" | "minute" | "timeZone">,
): number {
  const { hour, minute, timeZone } = time;
  const asUtc = Date.UTC(date.year, date.month, date.day, hour, minute);
  // Offsets either side of the target cover any transition within a day.
  const before = asUtc - offsetAt(asUtc - 12 * 3_600_000, timeZone);
  const after = asUtc - offsetAt(asUtc + 12 * 3_600_000, timeZone);
  const target = new Date(asUtc);
  const matches = [before, after].filter((candidate) => {
    const wall = wallClockAt(candidate, timeZone);
    return (
      wall.year === target.getUTCFullYear() &&
      wall.month === target.getUTCMonth() &&
      wall.day === target.getUTCDate() &&
      wall.hour === hour &&
      wall.minute === minute
    );
  });
  if (matches.length > 0) return Math.min(...matches);
  // Skipped by a spring-forward jump: the pre-jump offset lands past it.
  return before;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/**
 * The first run of a wall-clock schedule strictly after `now`. Monthly runs
 * land on the last day of the month in the chosen zone.
 */
export function nextScheduledRun(
  interval: RankScheduleInterval,
  time: RankScheduleTime,
  now: number,
): number {
  const today = wallClockAt(now, time.timeZone);
  const at = (year: number, month: number, day: number) =>
    zonedTimeToUtc({ year, month, day }, time);

  if (interval === "monthly") {
    for (let offset = 0; ; offset++) {
      const month = today.month + offset;
      const year = today.year + Math.floor(month / 12);
      const monthOfYear = ((month % 12) + 12) % 12;
      const run = at(year, monthOfYear, lastDayOfMonth(year, monthOfYear));
      if (run > now) return run;
    }
  }

  const step = interval === "daily" ? 1 : 7;
  const firstDay =
    interval === "weekly"
      ? today.day + (((time.weekday ?? today.weekday) - today.weekday + 7) % 7)
      : today.day;
  for (let day = firstDay; ; day += step) {
    const run = at(today.year, today.month, day);
    if (run > now) return run;
  }
}
