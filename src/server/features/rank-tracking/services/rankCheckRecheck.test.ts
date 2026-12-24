import { describe, expect, it } from "vitest";
import { selectPairsToRecheck } from "./rankCheckRecheck";

const keywords = [
  { id: "kw-dropped", keyword: "dropped" },
  { id: "kw-stuck", keyword: "stuck" },
  { id: "kw-new", keyword: "new" },
  { id: "kw-mobile", keyword: "mobile only" },
  { id: "kw-error", keyword: "errored" },
];

describe("selectPairsToRecheck", () => {
  it("rechecks a miss only when something says the domain should be there", () => {
    const pairs = selectPairsToRecheck({
      suspicious: new Set(),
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

  it("selects a pair once when it is both a miss and suspicious", () => {
    const pairs = selectPairsToRecheck({
      keywords: [{ id: "kw", keyword: "kw" }],
      devices: ["desktop"],
      current: [{ trackingKeywordId: "kw", device: "desktop", position: null }],
      previous: [{ trackingKeywordId: "kw", device: "desktop", position: 2 }],
      suspicious: new Set(["kw:desktop"]),
    });
    expect(pairs).toHaveLength(1);
  });

  it("rechecks a suspicious page even when the domain ranks on it", () => {
    const pairs = selectPairsToRecheck({
      keywords: [{ id: "kw", keyword: "kw" }],
      devices: ["desktop", "mobile"],
      current: [
        { trackingKeywordId: "kw", device: "desktop", position: 3 },
        { trackingKeywordId: "kw", device: "mobile", position: 3 },
      ],
      previous: [{ trackingKeywordId: "kw", device: "desktop", position: 2 }],
      suspicious: new Set(["kw:mobile"]),
    });
    expect(pairs).toEqual([
      { keywordId: "kw", keyword: "kw", device: "mobile" },
    ]);
  });
});
