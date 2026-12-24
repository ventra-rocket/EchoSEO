import * as cheerio from "cheerio";
import { sortBy } from "remeda";
import { analyzeDocument } from "@/server/lib/audit/page-analyzer";
import { visibleText } from "@/server/lib/audit/text-extract";
import type { GscSearchAnalyticsRow } from "@/server/lib/gscClient";
import { createTopicMatcher } from "@/shared/keyword-ideas";
import type { BriefCheck, PageBrief } from "@/shared/search-improvement";

const MAX_MISSING_QUERIES = 12;
const MIN_QUERY_IMPRESSIONS = 5;
const MAX_COMPETING_PAGES = 5;
/** A page shown less than this for the query is not competing for it. */
const COMPETING_SHARE = 0.2;
/** Below this the text is probably written by JavaScript, which we do not run. */
const MIN_READABLE_WORDS = 50;

export type FetchedPage = {
  html: string;
  statusCode: number;
  finalUrl: string;
  /** The X-Robots-Tag response header, which can also keep a page out. */
  robotsHeader: string | null;
};

/** Without the fragment and a closing slash, which do not change the page. */
function comparableUrl(url: string): string {
  return url.replace(/#.*$/, "").replace(/\/$/, "");
}

function sameUrl(a: string, b: string): boolean {
  return comparableUrl(a) === comparableUrl(b);
}

/** `none` means noindex, but "max-image-preview:none" does not. */
function blocksIndexing(directives: string | null): boolean {
  return (directives ?? "").split(",").some((part) => {
    const directive = part.trim().toLowerCase();
    return directive === "none" || /(^|:\s*)noindex$/.test(directive);
  });
}

/** Reads what a page says about a query, from its HTML as served. */
export function readPage(
  pageUrl: string,
  query: string,
  { html, statusCode, finalUrl, robotsHeader }: FetchedPage,
): { page: NonNullable<PageBrief["page"]>; covers: (q: string) => boolean } {
  const redirected = !sameUrl(finalUrl, pageUrl);
  const access: BriefCheck[] = [
    {
      id: "status",
      result: statusCode === 200 ? "pass" : "fail",
      found: String(statusCode),
    },
    {
      id: "redirect",
      result: redirected ? "fail" : "pass",
      found: redirected ? finalUrl : null,
    },
  ];
  // The words of an error page say nothing about the page that should be there.
  if (statusCode !== 200) {
    return { page: { wordCount: 0, checks: access }, covers: () => true };
  }

  const $ = cheerio.load(html);
  const analysis = analyzeDocument($, finalUrl, statusCode, 0);
  const body = $("body").get(0);
  const covers = createTopicMatcher(
    [
      analysis.title,
      analysis.metaDescription,
      body ? visibleText(body) : "",
    ].join(" "),
  );
  const readable = analysis.wordCount >= MIN_READABLE_WORDS;
  const mentions = (id: BriefCheck["id"], found: string): BriefCheck => ({
    id,
    result: createTopicMatcher(found)(query) ? "pass" : "fail",
    found: found || null,
  });
  const canonical =
    analysis.canonical && URL.canParse(analysis.canonical, finalUrl)
      ? new URL(analysis.canonical, finalUrl).href
      : null;
  const blocking = [robotsHeader, analysis.robotsMeta].find(blocksIndexing);

  return {
    page: {
      wordCount: analysis.wordCount,
      checks: [
        ...access,
        {
          id: "noindex",
          result: blocking ? "fail" : "pass",
          found: blocking ?? null,
        },
        {
          id: "canonical",
          result: canonical && !sameUrl(canonical, finalUrl) ? "fail" : "pass",
          found: canonical,
        },
        mentions("title", analysis.title),
        mentions("h1", analysis.h1s.join(" / ")),
        mentions("description", analysis.metaDescription),
        {
          id: "body",
          result: covers(query) ? "pass" : readable ? "fail" : "unknown",
          found: null,
        },
      ],
    },
    // A page we could not read covers everything, so nothing is reported missing.
    covers: readable ? covers : () => true,
  };
}

/** The page's queries its text does not cover, most shown first. */
export function findMissingQueries(
  rows: GscSearchAnalyticsRow[],
  covers: (query: string) => boolean,
): PageBrief["missingQueries"] {
  const missing = rows.flatMap((row) => {
    const query = row.keys?.[0];
    return query &&
      row.position !== undefined &&
      row.impressions >= MIN_QUERY_IMPRESSIONS &&
      !covers(query)
      ? [{ query, impressions: row.impressions, position: row.position }]
      : [];
  });
  return sortBy(missing, [(row) => row.impressions, "desc"]).slice(
    0,
    MAX_MISSING_QUERIES,
  );
}

/** Other pages shown for the query at least a fifth as often as the busiest. */
export function findCompetingPages(
  rows: GscSearchAnalyticsRow[],
  pageUrl: string,
): PageBrief["competingPages"] {
  const busiest = Math.max(0, ...rows.map((row) => row.impressions));
  const pages = rows.flatMap((row) => {
    const page = row.keys?.[0];
    return page &&
      row.position !== undefined &&
      !sameUrl(page, pageUrl) &&
      row.impressions >= busiest * COMPETING_SHARE
      ? [{ page, impressions: row.impressions, position: row.position }]
      : [];
  });
  return sortBy(pages, [(row) => row.impressions, "desc"]).slice(
    0,
    MAX_COMPETING_PAGES,
  );
}
