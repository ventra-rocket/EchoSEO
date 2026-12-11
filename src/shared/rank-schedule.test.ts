import { afterEach, describe, expect, it, vi } from "vitest";
import {
  nextScheduledRun,
  scheduleTimeFromConfig,
  zonedTimeToUtc,
  type RankScheduleTime,
} from "./rank-schedule";
import { computeNextCheckAt } from "./rank-tracking";

const at = (iso: string) => new Date(iso).getTime();
const iso = (ts: number) => new Date(ts).toISOString();

function time(overrides: Partial<RankScheduleTime>): RankScheduleTime {
  return {
    hour: 9,
    minute: 0,
    weekday: null,
    timeZone: "America/New_York",
    ...overrides,
  };
}

describe("zonedTimeToUtc", () => {
  it("runs a time the spring-forward jump skips just after the jump", () => {
    // 02:30 does not exist in New York on 2026-03-08; 03:30 EDT does.
    expect(
      iso(
        zonedTimeToUtc(
          { year: 2026, month: 2, day: 8 },
          { hour: 2, minute: 30, timeZone: "America/New_York" },
        ),
      ),
    ).toBe("2026-03-08T07:30:00.000Z");
  });

  it("runs a time the fall-back repeats at its first occurrence", () => {
    // 01:30 happens twice in New York on 2026-11-01: EDT first, then EST.
    expect(
      iso(
        zonedTimeToUtc(
          { year: 2026, month: 10, day: 1 },
          { hour: 1, minute: 30, timeZone: "America/New_York" },
        ),
      ),
    ).toBe("2026-11-01T05:30:00.000Z");
  });
});

describe("nextScheduledRun", () => {
  it("keeps a daily 09:00 at 09:00 local across the DST change", () => {
    const daily = time({});
    // Saturday 10:00 EST: next is Sunday 09:00, already on EDT (UTC-4).
    expect(
      iso(nextScheduledRun("daily", daily, at("2026-03-07T15:00:00Z"))),
    ).toBe("2026-03-08T13:00:00.000Z");
    // Two days earlier the same 09:00 is 14:00 UTC (EST, UTC-5).
    expect(
      iso(nextScheduledRun("daily", daily, at("2026-03-06T15:00:00Z"))),
    ).toBe("2026-03-07T14:00:00.000Z");
  });

  it("keeps a weekly run on its local hour across the DST change", () => {
    const monday = time({ weekday: 1 });
    // A fixed UTC anchor from the week before would land at 14:00 UTC.
    expect(
      iso(nextScheduledRun("weekly", monday, at("2026-03-03T15:00:00Z"))),
    ).toBe("2026-03-09T13:00:00.000Z");
  });

  it("puts a weekly pick on the user's weekday even when UTC is a day behind", () => {
    const mondayMorning = time({
      weekday: 1,
      hour: 6,
      timeZone: "Asia/Ho_Chi_Minh",
    });
    // Monday 06:00 in Vietnam is Sunday 23:00 UTC.
    expect(
      iso(
        nextScheduledRun("weekly", mondayMorning, at("2026-12-11T00:00:00Z")),
      ),
    ).toBe("2026-12-13T23:00:00.000Z");
  });

  it("runs a pick later today today, and a passed one next time", () => {
    const now = at("2026-12-11T05:00:00Z"); // Friday 12:00 in Vietnam
    expect(
      iso(
        nextScheduledRun(
          "daily",
          time({ hour: 20, timeZone: "Asia/Ho_Chi_Minh" }),
          now,
        ),
      ),
    ).toBe("2026-12-11T13:00:00.000Z");
    expect(
      iso(
        nextScheduledRun(
          "weekly",
          time({ weekday: 5, timeZone: "Asia/Ho_Chi_Minh" }),
          now,
        ),
      ),
    ).toBe("2026-12-18T02:00:00.000Z");
  });

  it("is strictly after now, so a run that just fired moves on", () => {
    const daily = time({ timeZone: "Asia/Ho_Chi_Minh" });
    expect(
      iso(nextScheduledRun("daily", daily, at("2026-12-11T02:00:00Z"))),
    ).toBe("2026-12-12T02:00:00.000Z");
  });

  it("runs monthly checks on the last day of the month in the user's zone", () => {
    const monthly = time({ hour: 8, timeZone: "Pacific/Auckland" });
    // 31 Dec 08:00 NZDT (UTC+13) is 30 Dec 19:00 UTC.
    expect(
      iso(nextScheduledRun("monthly", monthly, at("2026-12-11T00:00:00Z"))),
    ).toBe("2026-12-30T19:00:00.000Z");
    // Fired exactly on time: next is 31 January.
    expect(
      iso(nextScheduledRun("monthly", monthly, at("2026-12-30T19:00:00Z"))),
    ).toBe("2027-01-30T19:00:00.000Z");
  });

  it("finds February's last day", () => {
    expect(
      iso(nextScheduledRun("monthly", time({}), at("2026-02-10T00:00:00Z"))),
    ).toBe("2026-02-28T14:00:00.000Z");
  });
});

describe("computeNextCheckAt with a chosen run time", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("follows the wall clock instead of stepping from the old anchor", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-07T15:00:00.000Z"));
    // The previous anchor was on EST; the pick keeps 09:00 local.
    expect(
      computeNextCheckAt("daily", "2026-03-07T14:00:00.000Z", time({})),
    ).toBe("2026-03-08T13:00:00.000Z");
  });

  it("keeps stepping from the UTC anchor for configs without a pick", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-07T15:00:00.000Z"));
    expect(computeNextCheckAt("daily", "2026-03-07T14:00:00.000Z", null)).toBe(
      "2026-03-08T14:00:00.000Z",
    );
  });
});

describe("scheduleTimeFromConfig", () => {
  it("reads no pick from a config created before run times existed", () => {
    expect(
      scheduleTimeFromConfig({
        scheduleHour: null,
        scheduleMinute: null,
        scheduleWeekday: null,
        scheduleTimeZone: null,
      }),
    ).toBeNull();
  });
});
