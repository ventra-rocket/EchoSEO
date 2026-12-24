import { reverse, sort } from "remeda";
import type { RankKeywordHistoryPoint } from "@/serverFunctions/rank-tracking";
import { parseRankTimestamp } from "./rankTimestamps";

// Shapes one keyword's flat position history for KeywordTrendModal's chart,
// history table and CSV file name.

export function deriveDevices(
  points: RankKeywordHistoryPoint[],
): Array<"desktop" | "mobile"> {
  const present = new Set(points.map((p) => p.device));
  return (["desktop", "mobile"] as const).filter((d) => present.has(d));
}

interface ChartRow extends Record<string, unknown> {
  checkedAt: number;
  desktop?: number;
  mobile?: number;
}

/**
 * Pivot flat rows into chart rows keyed by checkedAt (ms). A null position is
 * plotted at `serpDepth` so it renders inside the muted bottom band and the
 * line connects down to it (a drop), rather than leaving a silent gap. A
 * suspect check is not a drop, so it is not plotted at all.
 */
export function buildChartData(
  points: RankKeywordHistoryPoint[],
  serpDepth: number,
): ChartRow[] {
  const byTime = new Map<number, ChartRow>();
  for (const p of points) {
    if (p.suspect) continue;
    const ts = parseRankTimestamp(p.checkedAt).getTime();
    const row = byTime.get(ts) ?? { checkedAt: ts };
    row[p.device] = p.position === null ? serpDepth : p.position;
    byTime.set(ts, row);
  }
  return sort([...byTime.values()], (a, b) => a.checkedAt - b.checkedAt);
}

interface HistoryRow {
  device: "desktop" | "mobile";
  checkedAt: string;
  position: number | null;
  previousPosition: number | null;
  suspect: boolean;
}

/**
 * One row per snapshot (newest first) with the previous-check position for the
 * same device, so the Δ column can reuse DeviceRankCell's 4-case logic. A
 * suspect check gets no change of its own, and the check after it is compared
 * with the last trusted one.
 */
export function buildHistoryRows(
  points: RankKeywordHistoryPoint[],
): HistoryRow[] {
  const prevByDevice = new Map<"desktop" | "mobile", number | null>();
  const rows: HistoryRow[] = [];
  // points are oldest-first; walk forward to capture the prior position.
  for (const p of points) {
    rows.push({
      device: p.device,
      checkedAt: p.checkedAt,
      position: p.position,
      previousPosition: p.suspect ? null : (prevByDevice.get(p.device) ?? null),
      suspect: p.suspect,
    });
    if (!p.suspect) prevByDevice.set(p.device, p.position);
  }
  return reverse(rows);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
