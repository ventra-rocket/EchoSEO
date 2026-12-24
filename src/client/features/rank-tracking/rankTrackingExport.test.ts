/**
 * What the exported table promises. The Search Console columns travel to people
 * who never saw the page they came from, so the file itself has to carry the
 * window and has to distinguish a keyword Google reported nothing for from one
 * the read never reached at all.
 */
import { describe, expect, it } from "vitest";
import { buildRankTrackingExport } from "./RankTrackingTableParts";
import type {
  RankTrackingRow,
  RankTrackingRowActuals,
} from "@/types/schemas/rank-tracking";

const WINDOW = { from: "2026-07-24", to: "2026-08-18" };

function row(
  keyword: string,
  gsc: RankTrackingRowActuals | null,
): RankTrackingRow {
  return {
    trackingKeywordId: `kw-${keyword}`,
    keyword,
    matchCase: false,
    pinned: false,
    searchVolume: 100,
    keywordDifficulty: 20,
    cpc: 1.5,
    desktop: {
      position: 4,
      previousPosition: 6,
      rankingUrl: "/a",
      serpFeatures: [],
      checkedAt: "2026-08-18 06:03:00",
      suspectCheckedAt: "2026-08-19 06:00:00",
    },
    mobile: {
      position: null,
      previousPosition: null,
      rankingUrl: null,
      serpFeatures: [],
      checkedAt: null,
      suspectCheckedAt: null,
    },
    gsc,
  };
}

describe("buildRankTrackingExport", () => {
  it("omits the Search Console columns entirely when the overlay is absent", () => {
    const { headers, rows } = buildRankTrackingExport(
      [row("seo tools", null)],
      true,
      false,
    );
    expect(headers.some((header) => header.startsWith("GSC"))).toBe(false);
    expect(rows[0]).toHaveLength(headers.length);
  });

  it("names the window in every Search Console header", () => {
    const { headers } = buildRankTrackingExport(
      [row("seo tools", null)],
      true,
      false,
      { window: WINDOW, complete: true },
    );
    expect(headers.slice(-3)).toEqual([
      "GSC Clicks (2026-07-24..2026-08-18)",
      "GSC Impressions (2026-07-24..2026-08-18)",
      "GSC Avg Position (2026-07-24..2026-08-18)",
    ]);
  });

  it("writes 0 for an absent keyword on a complete read — Google reported nothing, not a proven zero", () => {
    const { rows } = buildRankTrackingExport(
      [row("never searched", null)],
      true,
      false,
      { window: WINDOW, complete: true },
    );
    // Clicks and impressions read 0 because Google's report named nothing for
    // this query; average position stays empty, because no impressions means
    // no position at all. The file writes the same 0 a genuinely rare,
    // Search-Console-omitted query would get — see gscCountTooltip for why.
    expect(rows[0].slice(-3)).toEqual([0, 0, ""]);
  });

  it("leaves the cells empty when the read was truncated — unknown, not zero", () => {
    const { rows } = buildRankTrackingExport(
      [row("never searched", null)],
      true,
      false,
      { window: WINDOW, complete: false },
    );
    expect(rows[0].slice(-3)).toEqual(["", "", ""]);
  });

  it("exports the measured numbers, rounding position to one decimal", () => {
    const { rows } = buildRankTrackingExport(
      [
        row("seo tools", {
          clicks: 12,
          impressions: 340,
          ctr: 0.035,
          position: 8.4444,
        }),
      ],
      true,
      false,
      { window: WINDOW, complete: true },
    );
    expect(rows[0].slice(-3)).toEqual([12, 340, 8.4]);
  });

  // A file read days later has to say when each position was taken, in a zone
  // that doesn't depend on whoever exported it.
  it("carries each device's check time in UTC, blank before the first check", () => {
    const { headers, rows } = buildRankTrackingExport(
      [row("seo tools", null)],
      true,
      true,
    );
    const desktopAt = headers.indexOf("Desktop Checked At (UTC)");
    const mobileAt = headers.indexOf("Mobile Checked At (UTC)");
    expect(rows[0][desktopAt]).toBe("2026-08-18 06:03");
    expect(rows[0][mobileAt]).toBe("");
  });

  it("says when a newer check was not trusted, so the position is older", () => {
    const { headers, rows } = buildRankTrackingExport(
      [row("seo tools", null)],
      true,
      true,
    );
    const cell = (header: string) => rows[0][headers.indexOf(header)];
    expect(cell("Desktop Newer Unreliable Check At (UTC)")).toBe(
      "2026-08-19 06:00",
    );
    expect(cell("Mobile Newer Unreliable Check At (UTC)")).toBe("");
  });
});
