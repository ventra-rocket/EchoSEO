import { describe, expect, it } from "vitest";
import { initialScheduleDraft, scheduleTimeSlots } from "./scheduleTime";
import { needsLanguageLabel } from "./rankTrackingMarkets";

const NOW = new Date("2026-12-11T05:00:00.000Z").getTime(); // Friday

const noPick = {
  scheduleHour: null,
  scheduleMinute: null,
  scheduleWeekday: null,
  scheduleTimeZone: null,
};

describe("initialScheduleDraft", () => {
  it("shows a chosen run time in the zone it was picked in", () => {
    expect(
      initialScheduleDraft(
        {
          nextCheckAt: "2026-12-14T02:00:00.000Z",
          scheduleHour: 9,
          scheduleMinute: 30,
          scheduleWeekday: 1,
          scheduleTimeZone: "Asia/Ho_Chi_Minh",
        },
        "Europe/Berlin",
        NOW,
      ),
    ).toEqual({
      hour: 9,
      minute: 30,
      weekday: 1,
      timeZone: "Asia/Ho_Chi_Minh",
    });
  });

  it("shows an older tracker's next run on the browser's clock", () => {
    // Sunday 23:15 UTC is Monday 06:15 in Vietnam.
    expect(
      initialScheduleDraft(
        { nextCheckAt: "2026-12-13T23:15:00.000Z", ...noPick },
        "Asia/Ho_Chi_Minh",
        NOW,
      ),
    ).toEqual({
      hour: 6,
      minute: 15,
      weekday: 1,
      timeZone: "Asia/Ho_Chi_Minh",
    });
  });

  it("starts a new tracker on a quarter hour between 04:00 and 09:45 UTC", () => {
    expect(initialScheduleDraft(null, "UTC", NOW, () => 0)).toMatchObject({
      hour: 4,
      minute: 0,
    });
    expect(initialScheduleDraft(null, "UTC", NOW, () => 0.99)).toMatchObject({
      hour: 9,
      minute: 45,
    });
  });
});

describe("scheduleTimeSlots", () => {
  it("offers quarter hours and keeps a stored odd minute selectable", () => {
    expect(scheduleTimeSlots(0)).toHaveLength(96);
    const slots = scheduleTimeSlots(9 * 60 + 17);
    expect(slots).toHaveLength(97);
    expect(slots.indexOf(9 * 60 + 17)).toBe(slots.indexOf(9 * 60 + 15) + 1);
  });
});

describe("needsLanguageLabel", () => {
  const en = {
    id: "1",
    domain: "a.com",
    locationCode: 2840,
    languageCode: "en",
  };
  const es = { ...en, id: "2", languageCode: "es" };
  const uk = { ...en, id: "3", locationCode: 2826 };

  it("names the language only when the same domain and country has another", () => {
    expect(needsLanguageLabel(en, [en, uk])).toBe(false);
    expect(needsLanguageLabel(en, [en, es, uk])).toBe(true);
    expect(needsLanguageLabel(uk, [en, es, uk])).toBe(false);
  });
});
