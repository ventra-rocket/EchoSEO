import { describe, expect, it } from "vitest";
import { formatExportTimestamp, parseRankTimestamp } from "./rankTimestamps";

describe("rank-tracking timestamps", () => {
  it("reads D1's zone-less form and a zoned ISO string as the same instant", () => {
    const instant = Date.UTC(2026, 6, 20, 0, 30);

    expect(parseRankTimestamp("2026-07-20 00:30:00").getTime()).toBe(instant);
    expect(parseRankTimestamp("2026-07-20T00:30:00.000Z").getTime()).toBe(
      instant,
    );
    expect(parseRankTimestamp("2026-07-20T07:30:00+07:00").getTime()).toBe(
      instant,
    );
  });

  it("exports in UTC, and an unreadable value as an empty cell", () => {
    expect(formatExportTimestamp("2026-07-20 00:30:00")).toBe(
      "2026-07-20 00:30",
    );
    expect(formatExportTimestamp("not a date")).toBe("");
  });
});
