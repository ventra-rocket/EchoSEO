import type { GscSearchAnalyticsRow } from "@/server/lib/gscClient";
import { sort } from "remeda";
import {
  DEFAULT_POSITION_RANGE,
  type PositionRange,
} from "@/types/schemas/search-performance";

/**
 * Pure shaping helpers for the Search Performance page. Kept separate from the
 * server function so the aggregation and striking-distance rules are unit
 * testable without a GSC client.
 */

type SearchPerformanceTotals = {
  clicks: number;
  impressions: number;
  /** 0..1 (clicks / impressions). */
  ctr: number;
  /** Impression-weighted average position; 0 when there were no impressions. */
  position: number;
};

type SearchPerformanceDimensionRow = {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

type StrikingDistanceRow = {
  query: string;
  page: string;
  clicks: number;
  impressions: number;
  position: number;
};

const STRIKING_DISTANCE_ROW_LIMIT = 100;

export function sumSearchTotals(
  rows: GscSearchAnalyticsRow[],
): SearchPerformanceTotals {
  let clicks = 0;
  let impressions = 0;
  let weightedPosition = 0;
  // Discover and Google News rows carry no position; averaging them in as 0
  // (or NaN) would corrupt the figure, so only ranked impressions weigh it.
  let positionedImpressions = 0;
  for (const row of rows) {
    clicks += row.clicks;
    impressions += row.impressions;
    if (typeof row.position === "number") {
      weightedPosition += row.position * row.impressions;
      positionedImpressions += row.impressions;
    }
  }
  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position:
      positionedImpressions > 0 ? weightedPosition / positionedImpressions : 0,
  };
}

/** Flatten single-dimension rows (query or page) into a keyed table row. */
export function toDimensionRows(
  rows: GscSearchAnalyticsRow[],
): SearchPerformanceDimensionRow[] {
  const output: SearchPerformanceDimensionRow[] = [];
  for (const row of rows) {
    const key = row.keys?.[0];
    if (!key) continue;
    output.push({
      key,
      clicks: row.clicks,
      impressions: row.impressions,
      ctr: row.ctr,
      // 0 = "no position", the same reading sumSearchTotals gives it.
      position: row.position ?? 0,
    });
  }
  return output;
}

/** Reduce `["query","page"]` rows to one striking-distance row per query.
 *
 *  GSC returns a row per page that ranks for a query, so a query fans out across
 *  every page it appears on. A query only belongs in the band when the site's
 *  BEST-ranking page for it sits there: if any page already ranks above it,
 *  improving a secondary page won't move traffic. So we collapse each query to
 *  its top page (lowest average position; ties broken by impressions) and keep
 *  it only when that top page is in band. Result is sorted by impressions and
 *  capped; `hasMore` says whether the cap dropped any. */
export function buildStrikingDistanceRows(
  rows: GscSearchAnalyticsRow[],
  { minPosition, maxPosition }: PositionRange = DEFAULT_POSITION_RANGE,
): { rows: StrikingDistanceRow[]; hasMore: boolean } {
  const topPageByQuery = new Map<string, StrikingDistanceRow>();
  for (const row of rows) {
    const query = row.keys?.[0];
    const page = row.keys?.[1];
    const position = row.position;
    if (!query || !page || position === undefined) continue;

    const current = topPageByQuery.get(query);
    const isBetter =
      !current ||
      position < current.position ||
      (position === current.position && row.impressions > current.impressions);
    if (!isBetter) continue;

    topPageByQuery.set(query, {
      query,
      page,
      clicks: row.clicks,
      impressions: row.impressions,
      position,
    });
  }

  const inBand = sort(
    Array.from(topPageByQuery.values()).filter(
      (row) =>
        row.position >= minPosition &&
        (maxPosition === null || row.position <= maxPosition),
    ),
    (a, b) => b.impressions - a.impressions,
  );
  return {
    rows: inBand.slice(0, STRIKING_DISTANCE_ROW_LIMIT),
    hasMore: inBand.length > STRIKING_DISTANCE_ROW_LIMIT,
  };
}

/** The same-length period immediately before [startDate, endDate], for the
 *  totals comparison. Dates are YYYY-MM-DD in UTC. */
export function previousPeriod(
  startDate: string,
  endDate: string,
): { startDate: string; endDate: string } {
  const dayMs = 24 * 60 * 60 * 1000;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  const lengthMs = Math.max(end - start, 0);
  const prevEnd = start - dayMs;
  const prevStart = prevEnd - lengthMs;
  return {
    startDate: formatUtcDate(prevStart),
    endDate: formatUtcDate(prevEnd),
  };
}

function formatUtcDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
