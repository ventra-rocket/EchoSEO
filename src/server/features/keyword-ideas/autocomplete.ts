import { z } from "zod";
import { buildCacheKey, getCached, setCached } from "@/server/lib/r2-cache";

/**
 * Google's search-box suggestions: free, no key, and good Vietnamese coverage.
 *
 * The endpoint is unofficial. Google can slow it down or block an address at any
 * time, so callers must work with some or none of the suggestions.
 */
const SUGGEST_ENDPOINT = "https://suggestqueries.google.com/complete/search";
const LOOKUP_TIMEOUT_MS = 6_000;
// A Worker keeps six connections open at once; one is left for Search Console.
const LOOKUP_CONCURRENCY = 5;
const CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;

const responseSchema = z
  .tuple([z.string(), z.array(z.string())])
  .rest(z.unknown());
const suggestTypesSchema = z.object({
  "google:suggesttype": z.array(z.string()).optional(),
});
const cachedSchema = z.array(z.string());

interface Suggestions {
  keywords: string[];
  /** Lookups that got no answer. */
  failed: number;
}

/** Pure: the suggested searches in one response, without suggested websites. */
export function parseSuggestions(json: unknown): string[] {
  const parsed = responseSchema.parse(json);
  const types = suggestTypesSchema.safeParse(parsed[4]).data?.[
    "google:suggesttype"
  ];
  return parsed[1].filter((_, index) => types?.[index] !== "NAVIGATION");
}

async function lookUp(
  query: string,
  market: { country: string; languageCode: string },
): Promise<string[]> {
  const url = new URL(SUGGEST_ENDPOINT);
  url.search = new URLSearchParams({
    client: "chrome",
    ie: "utf-8",
    oe: "utf-8",
    hl: market.languageCode,
    gl: market.country,
    q: query,
  }).toString();
  const response = await fetch(url, {
    // A blocked address is redirected to a CAPTCHA page. That is a refusal.
    redirect: "manual",
    signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new SuggestRefusedError(response.status);
  }
  return parseSuggestions(await response.json());
}

class SuggestRefusedError extends Error {
  constructor(status: number) {
    super(`Google suggestions answered HTTP ${status}`);
    this.name = "SuggestRefusedError";
  }
}

/**
 * Suggestions for every query, in query order and without duplicates. Only a
 * complete answer is cached. The cache is shared between workspaces: it holds
 * public suggestions and nothing about who asked.
 */
export async function fetchSuggestions(
  queries: string[],
  market: { country: string; languageCode: string },
  beforeLookup: () => Promise<void>,
): Promise<Suggestions> {
  const cacheKey = await buildCacheKey("kw:suggest", { ...market, queries });
  const cached = cachedSchema.safeParse(await getCached(cacheKey));
  if (cached.success) return { keywords: cached.data, failed: 0 };

  await beforeLookup();
  const answers: string[][] = [];
  let failed = 0;
  let next = 0;
  let refused = false;
  const worker = async () => {
    while (next < queries.length) {
      const index = next++;
      // Once Google refuses, more lookups only prolong the block.
      if (refused) {
        failed++;
        continue;
      }
      try {
        answers[index] = await lookUp(queries[index], market);
      } catch (error) {
        failed++;
        if (error instanceof SuggestRefusedError) refused = true;
        console.warn("keyword-ideas.suggest-failed:", error);
      }
    }
  };
  await Promise.all(Array.from({ length: LOOKUP_CONCURRENCY }, worker));

  const keywords = [...new Set(answers.flat())];
  if (failed === 0) {
    await setCached(cacheKey, keywords, CACHE_TTL_SECONDS).catch((error) => {
      console.error("keyword-ideas.cache-write failed:", error);
    });
  }
  return { keywords, failed };
}
