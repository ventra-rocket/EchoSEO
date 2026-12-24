/**
 * A check that got an unusual results page is listed in a keyword's history but
 * is never plotted, and the changes around it skip over it.
 */
import { describe, expect, it } from "vitest";
import type { RankKeywordHistoryPoint } from "@/serverFunctions/rank-tracking";
import { buildChartData, buildHistoryRows } from "./keywordTrendData";
import { previousTrustedPosition } from "./RankTrackingHistoryMatrix";

function point(
  day: number,
  position: number | null,
  suspect = false,
): RankKeywordHistoryPoint {
  return {
    device: "desktop",
    checkedAt: `2026-12-0${day} 08:00:00`,
    position,
    suspect,
  };
}

const points = [point(1, 5), point(2, null, true), point(3, 9), point(4, null)];

describe("keyword trend data", () => {
  it("leaves suspect checks off the chart but keeps a real miss", () => {
    expect(buildChartData(points, 20).map((row) => row.desktop)).toEqual([
      5, 9, 20,
    ]);
  });

  it("compares the check after a suspect one with the last trusted one", () => {
    expect(
      buildHistoryRows(points).map((row) => [
        row.position,
        row.previousPosition,
        row.suspect,
      ]),
    ).toEqual([
      [null, 9, false],
      [9, 5, false],
      [null, null, true],
      [5, null, false],
    ]);
  });
});

describe("previousTrustedPosition", () => {
  it("looks past suspect checks, but not past a miss", () => {
    const runs = points.map((p) => ({ runId: p.checkedAt, ...p }));
    const byRun = new Map(
      runs.map((run) => [
        run.runId,
        { ...run, trackingKeywordId: "kw", checked: true },
      ]),
    );
    expect(previousTrustedPosition(byRun, runs, 2)).toBe(5);
    expect(previousTrustedPosition(byRun, [...runs, runs[0]], 4)).toBeNull();
    expect(previousTrustedPosition(byRun, runs, 0)).toBeNull();
  });
});
