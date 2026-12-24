/** Shapes shared by Search Console drops, page briefs and improvement tasks. */

export type SearchNumbers = {
  clicks: number;
  impressions: number;
  /** Average position; null when the site did not appear. */
  position: number | null;
};

/**
 * What changed most behind a loss of clicks.
 * - gone: no longer appears in search at all
 * - ranking: the average position got worse
 * - demand: shown less often at about the same position
 * - ctr: shown as often, at about the same position, but clicked less
 */
export type DropCause = "gone" | "ranking" | "demand" | "ctr";

export type SearchDrop = {
  /** The page URL or the query. */
  key: string;
  /** For a query, the page that brought most of its clicks. */
  page: string | null;
  before: SearchNumbers;
  after: SearchNumbers;
  cause: DropCause;
};

/** Longest window read on each side of a change, in days. */
export const RESULT_MAX_DAYS = 28;
/** Full weeks of data needed before a result is judged. */
export const RESULT_VERDICT_DAYS = 14;

export type TaskVerdict = "better" | "worse" | "mixed" | "unclear";

export type SearchTaskResult =
  /** The change is older than the data Search Console keeps. */
  | { state: "expired" }
  /** Not one full week of data after the change yet. */
  | { state: "waiting"; readyOn: string }
  | {
      state: "ready";
      days: number;
      before: { startDate: string; endDate: string };
      after: { startDate: string; endDate: string };
      query: { before: SearchNumbers; after: SearchNumbers };
      page: { before: SearchNumbers; after: SearchNumbers };
      /** Clicks of the rest of the site, to tell the page from the season. */
      restOfSite: { before: number; after: number };
      /** Null until there are two full weeks. */
      verdict: TaskVerdict | null;
    };

export type BriefCheckId =
  | "status"
  | "redirect"
  | "noindex"
  | "canonical"
  | "title"
  | "h1"
  | "description"
  | "body";

export type BriefCheck = {
  id: BriefCheckId;
  /** unknown: the page's HTML does not let us tell. */
  result: "pass" | "fail" | "unknown";
  /** What the page has now: the title text, the canonical URL, the status. */
  found: string | null;
};

export type PageBrief = {
  pageUrl: string;
  query: string;
  /** Whether Search Console answered; the two query lists are empty if not. */
  searchData: "ready" | "not_connected" | "unavailable";
  /** Null when the page could not be fetched. */
  page: { wordCount: number; checks: BriefCheck[] } | null;
  /** The page's own queries whose words its text does not contain. */
  missingQueries: { query: string; impressions: number; position: number }[];
  /** Other pages of the site that show for the same query. */
  competingPages: { page: string; impressions: number; position: number }[];
  /** Questions Google suggests around the query. Empty when it did not answer. */
  questions: string[];
};
