import { describe, expect, it } from "vitest";
import {
  extractUrlPath,
  parseDisplayDate,
  truncateMiddle,
} from "./backlinksPageUtils";

describe("truncateMiddle", () => {
  it("returns the value unchanged when it already fits", () => {
    expect(truncateMiddle("short", 10)).toBe("short");
    expect(truncateMiddle("exactly-ten", "exactly-ten".length)).toBe(
      "exactly-ten",
    );
  });

  it("never returns a string longer than maxLength", () => {
    const value = "/very/long/path/segment/that/keeps/going/here";
    for (let maxLength = 0; maxLength <= value.length; maxLength++) {
      expect(truncateMiddle(value, maxLength).length).toBeLessThanOrEqual(
        maxLength,
      );
    }
  });

  it("keeps head and tail around a middle ellipsis", () => {
    expect(truncateMiddle("abcdefghijklmno", 10)).toBe("abc...mno");
    expect(truncateMiddle("/very/long/path/segment/here", 12)).toBe(
      "/ver...here",
    );
  });

  it("head-truncates when there is no room for both sides", () => {
    expect(truncateMiddle("abcdefgh", 4)).toBe("a...");
    expect(truncateMiddle("abcdefgh", 3)).toBe("abc");
    expect(truncateMiddle("abcdefgh", 2)).toBe("ab");
  });
});

describe("extractUrlPath", () => {
  it("keeps path, query and hash and drops the origin", () => {
    expect(extractUrlPath("https://example.com/a/b?c=1#d")).toBe("/a/b?c=1#d");
  });

  it("returns the input unchanged when it is not a URL", () => {
    expect(extractUrlPath("not a url")).toBe("not a url");
  });
});

// `new Date("2026-03-01")` is UTC midnight, which reads as Feb 28 anywhere
// west of UTC. Calendar dates must land on the same local day everywhere.
describe("parseDisplayDate", () => {
  it("reads a date-only value as that local calendar day", () => {
    const parsed = parseDisplayDate("2026-03-01");
    expect([parsed.getFullYear(), parsed.getMonth(), parsed.getDate()]).toEqual(
      [2026, 2, 1],
    );
  });

  it("reads a year-month value as the first of that month", () => {
    const parsed = parseDisplayDate("2026-03");
    expect([parsed.getMonth(), parsed.getDate()]).toEqual([2, 1]);
  });

  it("leaves a timestamp with an offset to Date", () => {
    expect(parseDisplayDate("2026-03-01T00:00:00Z").toISOString()).toBe(
      "2026-03-01T00:00:00.000Z",
    );
  });
});
