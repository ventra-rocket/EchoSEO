import {
  RESULT_MAX_DAYS,
  RESULT_VERDICT_DAYS,
  type SearchNumbers,
  type TaskVerdict,
} from "@/shared/search-improvement";
import { addDays, daysBetween } from "@/shared/utc-date";

const WEEK = 7;
const MIN_IMPRESSIONS_FOR_POSITION = 10;
const POSITION_CHANGE = 1;
/** Fewer clicks than this on the rest of the site say nothing about the season. */
const MIN_REST_CLICKS = 50;

/**
 * The same number of full weeks on each side of the change, leaving out the day
 * itself. Full weeks, because weekends would otherwise tip the comparison.
 */
export function resultWindows(changedOn: string, lastDay: string) {
  const available = daysBetween(changedOn, lastDay);
  const days = Math.min(
    RESULT_MAX_DAYS,
    Math.max(0, Math.floor(available / WEEK)) * WEEK,
  );
  if (days === 0) return null;
  return {
    days,
    before: {
      startDate: addDays(changedOn, -days),
      endDate: addDays(changedOn, -1),
    },
    after: {
      startDate: addDays(changedOn, 1),
      endDate: addDays(changedOn, days),
    },
  };
}

/** The date the first full week of data after a change is available. */
export function resultReadyOn(changedOn: string, lagDays: number): string {
  return addDays(changedOn, WEEK + lagDays);
}

type Pair = { before: SearchNumbers; after: SearchNumbers };

/**
 * Judges the query's position and the page's clicks. The page is held against
 * what the rest of the site did meanwhile, so a seasonal rise is not credited to
 * the change. Search Console shows what happened, not why.
 */
export function judgeResult(input: {
  days: number;
  query: Pair;
  page: Pair;
  restOfSite: { before: number; after: number };
}): TaskVerdict | null {
  if (input.days < RESULT_VERDICT_DAYS) return null;
  const signals = [
    positionSignal(input.query),
    clicksSignal(input.page, input.restOfSite),
  ];
  const better = signals.includes(1);
  const worse = signals.includes(-1);
  if (better && worse) return "mixed";
  if (better) return "better";
  return worse ? "worse" : "unclear";
}

function positionSignal({ before, after }: Pair): -1 | 0 | 1 {
  if (
    before.position === null ||
    after.position === null ||
    Math.min(before.impressions, after.impressions) <
      MIN_IMPRESSIONS_FOR_POSITION
  ) {
    return 0;
  }
  const gained = before.position - after.position;
  if (gained >= POSITION_CHANGE) return 1;
  return gained <= -POSITION_CHANGE ? -1 : 0;
}

function clicksSignal(
  { before, after }: Pair,
  rest: { before: number; after: number },
): -1 | 0 | 1 {
  const siteTrend =
    Math.min(rest.before, rest.after) >= MIN_REST_CLICKS
      ? rest.after / rest.before
      : 1;
  const expected = before.clicks * siteTrend;
  const noise = 2 * Math.sqrt(Math.max(expected + after.clicks, 1));
  const change = after.clicks - expected;
  if (change >= noise) return 1;
  return change <= -noise ? -1 : 0;
}
