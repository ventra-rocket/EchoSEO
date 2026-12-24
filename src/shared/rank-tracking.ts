import {
  AUTUMN_SEO_DATA_CREDITS_PER_USD,
  SEO_DATA_COST_MARKUP,
  roundUsdForBilling,
} from "./billing";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import type { SerpSource } from "./serp-source";
import { nextScheduledRun, type RankScheduleTime } from "./rank-schedule";

// ---------------------------------------------------------------------------
// Cost constants
// ---------------------------------------------------------------------------

/** DataForSEO Live API: cost of first page (10 results) */
const LIVE_BASE_PAGE_COST_USD = 0.002;

/** DataForSEO Live API: cost of each additional page (75% of base) */
const LIVE_EXTRA_PAGE_COST_USD = 0.0015;

/** DataForSEO task queue (standard priority): cost of first page (10 results) */
const QUEUED_BASE_PAGE_COST_USD = 0.0006;

/** DataForSEO task queue (standard priority): cost of each additional page (75% of base) */
const QUEUED_EXTRA_PAGE_COST_USD = 0.00045;

/** Cloro bills credits per Google page, the same for live and queued reads. */
export const CLORO_FIRST_PAGE_CREDITS = 3;
const CLORO_EXTRA_PAGE_CREDITS = 2;

/** Cloro's smallest plan ($30 for 37,500 credits); larger plans cost less. */
const CLORO_MAX_USD_PER_CREDIT = 0.0008;

/**
 * How a rank check reaches DataForSEO: "live" is the instant endpoint used for
 * manual checks; "queued" is the cheaper task queue used for scheduled checks.
 */
type RankCheckMethod = "live" | "queued";

/** How many keywords are checked per batch */
export const KEYWORDS_PER_BATCH = 10;

/** Approximate seconds per batch */
export const SECONDS_PER_BATCH = 6;

/** Maximum keywords allowed per rank tracking config */
export const MAX_KEYWORDS_PER_CONFIG = 1000;

/**
 * Maximum active configs (domain+location combos) per project. A soft guard
 * against runaway scheduled DataForSEO workload, not a product constraint, so
 * projects tracking many domain/location combos aren't blocked. Unattended
 * spending is gated separately by each config's `scheduledEnabled` opt-in.
 */
export const MAX_CONFIGS_PER_PROJECT = 500;

// ---------------------------------------------------------------------------
// Cost estimation
// ---------------------------------------------------------------------------

/** DataForSEO cost for a single SERP request at the given depth. */
function costPerSerpAtDepth(depth: number, method: RankCheckMethod): number {
  const pages = depth / 10;
  return method === "queued"
    ? QUEUED_BASE_PAGE_COST_USD + (pages - 1) * QUEUED_EXTRA_PAGE_COST_USD
    : LIVE_BASE_PAGE_COST_USD + (pages - 1) * LIVE_EXTRA_PAGE_COST_USD;
}

export function depthToPages(depth: number): number {
  return depth / 10;
}

export function pagesToDepth(pages: number): number {
  return pages * 10;
}

export function estimateRankCheckCredits(
  keywordCount: number,
  devices: RankTrackingConfig["devices"],
  depth: number,
  method: RankCheckMethod,
  source: SerpSource = "dataforseo",
) {
  const totalChecks = keywordCount * devicesCount(devices);
  if (source === "cloro") {
    // Self-host only: the operator pays Cloro directly, so no markup or credits.
    const credits =
      CLORO_FIRST_PAGE_CREDITS +
      (depthToPages(depth) - 1) * CLORO_EXTRA_PAGE_CREDITS;
    return {
      costUsd: roundUsdForBilling(
        totalChecks * credits * CLORO_MAX_USD_PER_CREDIT,
      ),
      costCredits: 0,
    };
  }
  const costUsd = roundUsdForBilling(
    totalChecks * costPerSerpAtDepth(depth, method) * SEO_DATA_COST_MARKUP,
  );
  const costCredits = Math.ceil(costUsd * AUTUMN_SEO_DATA_CREDITS_PER_USD);
  return { costUsd, costCredits };
}

// ---------------------------------------------------------------------------
// Schedule
// ---------------------------------------------------------------------------

type ScheduledRankTrackingInterval = Exclude<
  RankTrackingConfig["scheduleInterval"],
  "manual"
>;

export function isScheduledRankTrackingInterval(
  interval: RankTrackingConfig["scheduleInterval"],
): interval is ScheduledRankTrackingInterval {
  return interval !== "manual";
}

/**
 * Values written to rank_tracking_configs.last_skip_reason. The column is
 * free-form text in the schema; this union keeps writers and the UI's
 * comparisons in sync.
 */
export type RankTrackingSkipReason =
  | "plan_required"
  | "key_missing"
  | "no_keywords"
  | "insufficient_credits";

function endOfMonthWithTime(source: Date, monthOffset = 0): Date {
  const endOfMonth = new Date(
    Date.UTC(
      source.getUTCFullYear(),
      source.getUTCMonth() + monthOffset + 1,
      0,
    ),
  );
  endOfMonth.setUTCHours(
    source.getUTCHours(),
    source.getUTCMinutes(),
    source.getUTCSeconds(),
    source.getUTCMilliseconds(),
  );
  return endOfMonth;
}

/**
 * Compute the next check time for a scheduled config.
 *
 * With a user-chosen wall-clock time (`scheduleTime`), the next run is the
 * first occurrence of that time in its zone after now, so it never drifts and
 * survives daylight-saving changes.
 *
 * Otherwise, if `previousNextCheckAt` is provided, advances from that anchor by
 * the interval until the result is in the future. This prevents schedule drift
 * when runs are delayed (e.g., a weekly config due Monday that fires on
 * Wednesday will still schedule the next check for the following Monday).
 *
 * Otherwise a random hour (04–09 UTC) and minute are chosen.
 */
export function computeNextCheckAt(
  interval: ScheduledRankTrackingInterval,
  previousNextCheckAt?: string | null,
  scheduleTime?: RankScheduleTime | null,
): string {
  const now = Date.now();
  if (scheduleTime) {
    return new Date(
      nextScheduledRun(interval, scheduleTime, now),
    ).toISOString();
  }

  if (interval === "monthly") {
    if (previousNextCheckAt) {
      const anchor = new Date(previousNextCheckAt);
      let monthOffset = 1;
      let nextDate = endOfMonthWithTime(anchor, monthOffset);
      while (nextDate.getTime() <= now) {
        monthOffset += 1;
        nextDate = endOfMonthWithTime(anchor, monthOffset);
      }
      return nextDate.toISOString();
    }

    const hour = 4 + Math.floor(Math.random() * 6);
    const minute = Math.floor(Math.random() * 60);
    const nextDate = endOfMonthWithTime(new Date());
    nextDate.setUTCHours(hour, minute, 0, 0);
    if (nextDate.getTime() <= now) {
      const followingMonth = endOfMonthWithTime(nextDate, 1);
      followingMonth.setUTCHours(hour, minute, 0, 0);
      return followingMonth.toISOString();
    }
    return nextDate.toISOString();
  }

  const daysAhead = interval === "daily" ? 1 : 7;

  if (previousNextCheckAt) {
    const anchor = new Date(previousNextCheckAt).getTime();
    const intervalMs = daysAhead * 86_400_000;
    const steps = Math.floor(Math.max(0, now - anchor) / intervalMs) + 1;
    return new Date(anchor + steps * intervalMs).toISOString();
  }

  const nextDate = new Date();
  nextDate.setUTCDate(nextDate.getUTCDate() + daysAhead);
  const hour = 4 + Math.floor(Math.random() * 6);
  const minute = Math.floor(Math.random() * 60);
  nextDate.setUTCHours(hour, minute, 0, 0);
  return nextDate.toISOString();
}

// ---------------------------------------------------------------------------
// Display labels
// ---------------------------------------------------------------------------

export function devicesLabel(devices: RankTrackingConfig["devices"]): string {
  if (devices === "both") return "Desktop + Mobile";
  return devices === "desktop" ? "Desktop" : "Mobile";
}

export function scheduleLabel(
  interval: RankTrackingConfig["scheduleInterval"],
): string {
  if (interval === "daily") return "Daily";
  if (interval === "weekly") return "Weekly";
  if (interval === "monthly") return "Monthly";
  return "Manual";
}

export function devicesCount(devices: RankTrackingConfig["devices"]): number {
  return devices === "both" ? 2 : 1;
}

// ---------------------------------------------------------------------------
// Tracked keyword case
// ---------------------------------------------------------------------------

/**
 * A keyword lowercased the way its tracker's language does it. Turkish needs
 * this: `"İstanbul".toLowerCase()` keeps a combining dot ("i̇stanbul") and
 * `"KIRMIZI".toLowerCase()` gives "kirmizi", a different word from "kırmızı".
 * A language tag the runtime rejects falls back to the locale-free form.
 */
export function lowercaseKeyword(
  keyword: string,
  languageCode: string,
): string {
  try {
    return keyword.toLocaleLowerCase(languageCode);
  } catch {
    return keyword.toLowerCase();
  }
}

/**
 * Whether a stored keyword is tracked with its own capitalization. Keywords are
 * stored lowercased unless the user asked to match case, so a stored keyword
 * that still differs from its lowercase form was kept as typed. Derived rather
 * than stored: a match-case keyword typed all lowercase is the same search
 * either way.
 */
export function isMatchCaseKeyword(
  keyword: string,
  languageCode: string,
): boolean {
  return keyword !== lowercaseKeyword(keyword, languageCode);
}

// ---------------------------------------------------------------------------
// Run outcome
// ---------------------------------------------------------------------------

/**
 * Whether a failed run's stored error says the provider has no Google results
 * for the tracker's location (DataForSEO answers every task of such a check
 * with "Invalid Field: 'location_code'."). Fail-open text matching, like
 * isProviderAuthFailureMessage: a changed wording loses the specific advice,
 * never shows a wrong one.
 */
export function isUnsupportedLocationRunError(
  errorMessage: string | null | undefined,
): boolean {
  return /invalid field:?\s*'?location_(code|name)/i.test(errorMessage ?? "");
}
