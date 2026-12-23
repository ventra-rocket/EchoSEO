import {
  GscNotConnectedError,
  GscService,
} from "@/server/features/gsc/services/GscService";
import {
  GSC_MAX_ROW_LIMIT,
  resolveDateRange,
} from "@/server/features/gsc/searchAnalytics";
import { normalizeKeyword } from "@/shared/keyword-text";
import {
  stripVietnameseAccents,
  type IdeaSiteData,
  type KeywordIdea,
} from "@/shared/keyword-ideas";

export type SiteNumbers = NonNullable<KeywordIdea["site"]>;

/**
 * The project's own Search Console queries that contain the seed, over the last
 * three months. Search Console is a bonus here: a failure is reported as
 * missing data and never costs the user the suggestions.
 */
export async function fetchSiteQueries(
  projectId: string,
  seed: string,
  languageCode: string,
): Promise<{ queries: Map<string, SiteNumbers>; siteData: IdeaSiteData }> {
  const queries = new Map<string, SiteNumbers>();
  // Many people type Vietnamese without accents, and Search Console lists those
  // searches separately.
  const spellings = new Set(
    languageCode === "vi" ? [seed, stripVietnameseAccents(seed)] : [seed],
  );
  try {
    const results = await Promise.all(
      [...spellings].map((expression) =>
        GscService.getPerformance({
          projectId,
          dimensions: ["query"],
          dateRange: "last_3_months",
          filters: [{ dimension: "query", operator: "contains", expression }],
          rowLimit: GSC_MAX_ROW_LIMIT,
        }),
      ),
    );
    for (const row of results.flatMap((result) => result.rows)) {
      const query = row.keys?.[0];
      if (!query || row.position === undefined) continue;
      queries.set(normalizeKeyword(query), {
        clicks: row.clicks,
        impressions: row.impressions,
        position: row.position,
      });
    }
    const window = resolveDateRange({ dateRange: "last_3_months" });
    return {
      queries,
      siteData: {
        state: "ready",
        property: results[0].siteUrl,
        from: window.startDate,
        to: window.endDate,
      },
    };
  } catch (error) {
    if (error instanceof GscNotConnectedError) {
      return { queries, siteData: { state: "not_connected" } };
    }
    console.warn("keyword-ideas.search-console failed:", error);
    return { queries, siteData: { state: "unavailable" } };
  }
}

/** Pure: two spellings of one search, with the position weighted by impressions. */
export function addSiteNumbers(a: SiteNumbers, b: SiteNumbers): SiteNumbers {
  const impressions = a.impressions + b.impressions;
  return {
    clicks: a.clicks + b.clicks,
    impressions,
    position:
      impressions > 0
        ? (a.position * a.impressions + b.position * b.impressions) /
          impressions
        : Math.min(a.position, b.position),
  };
}
