import { describe, expect, it } from "vitest";
import { selectMissesToRecheck } from "./rankCheckRecheck";

const keywords = [
  { id: "kw-dropped", keyword: "dropped" },
  { id: "kw-stuck", keyword: "stuck" },
  { id: "kw-new", keyword: "new" },
  { id: "kw-mobile", keyword: "mobile only" },
  { id: "kw-error", keyword: "errored" },
];

describe("selectMissesToRecheck", () => {
  it("rechecks a miss only when something says the domain should be there", () => {
    const pairs = selectMissesToRecheck({
      keywords,
      devices: ["desktop", "mobile"],
      current: [
        // Ranked last time, missing now: suspect.
        { trackingKeywordId: "kw-dropped", device: "desktop", position: null },
        { trackingKeywordId: "kw-dropped", device: "mobile", position: 5 },
        // Missing now and last time: a real absence, not rechecked again.
        { trackingKeywordId: "kw-stuck", device: "desktop", position: null },
        { trackingKeywordId: "kw-stuck", device: "mobile", position: null },
        // Never checked before: its first answer sets the baseline.
        { trackingKeywordId: "kw-new", device: "desktop", position: null },
        { trackingKeywordId: "kw-new", device: "mobile", position: null },
        // Ranks on mobile in this run, missing on desktop: suspect.
        { trackingKeywordId: "kw-mobile", device: "desktop", position: null },
        { trackingKeywordId: "kw-mobile", device: "mobile", position: 12 },
        // kw-error got no answer at all: not a miss, left for the next run.
      ],
      previous: [
        { trackingKeywordId: "kw-dropped", device: "desktop", position: 4 },
        { trackingKeywordId: "kw-dropped", device: "mobile", position: 6 },
        { trackingKeywordId: "kw-stuck", device: "desktop", position: null },
        { trackingKeywordId: "kw-stuck", device: "mobile", position: null },
        { trackingKeywordId: "kw-mobile", device: "desktop", position: null },
        { trackingKeywordId: "kw-mobile", device: "mobile", position: 15 },
        { trackingKeywordId: "kw-error", device: "desktop", position: 3 },
      ],
    });

    expect(pairs).toEqual([
      { keywordId: "kw-dropped", keyword: "dropped", device: "desktop" },
      { keywordId: "kw-new", keyword: "new", device: "desktop" },
      { keywordId: "kw-new", keyword: "new", device: "mobile" },
      { keywordId: "kw-mobile", keyword: "mobile only", device: "desktop" },
    ]);
  });

  it("selects each pair at most once, so the extra spend is one read per miss", () => {
    const pairs = selectMissesToRecheck({
      keywords: [{ id: "kw", keyword: "kw" }],
      devices: ["desktop"],
      current: [{ trackingKeywordId: "kw", device: "desktop", position: null }],
      previous: [{ trackingKeywordId: "kw", device: "desktop", position: 2 }],
    });
    expect(pairs).toHaveLength(1);
  });
});
