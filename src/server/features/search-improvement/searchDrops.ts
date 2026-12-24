import { sortBy } from "remeda";
import type { GscSearchAnalyticsRow } from "@/server/lib/gscClient";
import type {
  DropCause,
  SearchDrop,
  SearchNumbers,
} from "@/shared/search-improvement";

const MIN_CLICKS_BEFORE = 10;
const MIN_CLICKS_LOST = 5;
const MAX_DROPS = 50;
/** Average positions move by less than this from one month to the next. */
const POSITION_WORSE_BY = 1;
const IMPRESSIONS_LOST_SHARE = 0.15;

const NOTHING: SearchNumbers = { clicks: 0, impressions: 0, position: null };

type Totals = SearchNumbers & { page: string | null };

/** Sums rows by their first key, with the position weighted by impressions. */
export function totalsByKey(
  rows: GscSearchAnalyticsRow[],
): Map<string, Totals> {
  const totals = new Map<string, Totals>();
  const pageClicks = new Map<string, number>();
  for (const row of rows) {
    const [key, page = null] = row.keys ?? [];
    if (!key) continue;
    const current = totals.get(key);
    const impressions = (current?.impressions ?? 0) + row.impressions;
    const position =
      row.position === undefined
        ? (current?.position ?? null)
        : current?.position == null || impressions === 0
          ? row.position
          : (current.position * current.impressions +
              row.position * row.impressions) /
            impressions;
    // The page that brings the most clicks stands for the query.
    const leads = !current || row.clicks > (pageClicks.get(key) ?? 0);
    if (leads) pageClicks.set(key, row.clicks);
    totals.set(key, {
      clicks: (current?.clicks ?? 0) + row.clicks,
      impressions,
      position,
      page: leads ? page : (current?.page ?? null),
    });
  }
  return totals;
}

function dropCause(before: SearchNumbers, after: SearchNumbers): DropCause {
  if (after.impressions === 0) return "gone";
  if (
    before.position !== null &&
    after.position !== null &&
    after.position - before.position >= POSITION_WORSE_BY
  ) {
    return "ranking";
  }
  return after.impressions < before.impressions * (1 - IMPRESSIONS_LOST_SHARE)
    ? "demand"
    : "ctr";
}

/**
 * Keys that lost more clicks than chance explains, biggest loss first. Clicks
 * scatter by about the square root of their number, so a loss counts from twice
 * that. `afterIsComplete` is false when Google cut the newer list short: a key
 * missing from it is then unknown, not gone.
 */
export function findDrops(
  beforeRows: GscSearchAnalyticsRow[],
  afterRows: GscSearchAnalyticsRow[],
  afterIsComplete: boolean,
): SearchDrop[] {
  const after = totalsByKey(afterRows);
  const drops: SearchDrop[] = [];
  for (const [key, { page, ...before }] of totalsByKey(beforeRows)) {
    const row = after.get(key);
    if (!row && !afterIsComplete) continue;
    const now: SearchNumbers = row
      ? {
          clicks: row.clicks,
          impressions: row.impressions,
          position: row.position,
        }
      : NOTHING;
    const lost = before.clicks - now.clicks;
    if (
      before.clicks < MIN_CLICKS_BEFORE ||
      lost < Math.max(MIN_CLICKS_LOST, 2 * Math.sqrt(before.clicks))
    ) {
      continue;
    }
    drops.push({
      key,
      page,
      before,
      after: now,
      cause: dropCause(before, now),
    });
  }
  return sortBy(drops, [
    (drop) => drop.before.clicks - drop.after.clicks,
    "desc",
  ]).slice(0, MAX_DROPS);
}
