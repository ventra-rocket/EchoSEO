import { env } from "cloudflare:workers";
import { sortBy } from "remeda";
import { fetchSuggestions } from "@/server/features/keyword-ideas/autocomplete";
import {
  buildIdeaQueries,
  classifyIdea,
} from "@/server/features/keyword-ideas/ideaQueries";
import {
  addSiteNumbers,
  fetchSiteQueries,
  type SiteNumbers,
} from "@/server/features/keyword-ideas/siteQueries";
import { AppError } from "@/server/lib/errors";
import { createDurableRateLimiter } from "@/server/lib/keyed-rate-limit";
import { getIsoCountryCode } from "@/shared/keyword-locations";
import { normalizeKeyword } from "@/shared/keyword-text";
import {
  stripVietnameseAccents,
  type KeywordIdea,
  type KeywordIdeasResult,
} from "@/shared/keyword-ideas";

// Every workspace on a server shares the server's address with Google, so one
// workspace must not be able to get all of them blocked.
const NEW_LOOKUPS_PER_HOUR = 60;

async function explore(input: {
  projectId: string;
  organizationId: string;
  seed: string;
  locationCode: number;
  languageCode: string;
  /** Also look up the seed followed by each letter of the alphabet. */
  letters: boolean;
}): Promise<KeywordIdeasResult> {
  const seed = normalizeKeyword(input.seed);
  if (!seed) throw new AppError("VALIDATION_ERROR", "Enter a keyword.");

  const { languageCode } = input;
  const market = {
    country: getIsoCountryCode(input.locationCode),
    languageCode,
  };
  const allowLookup = createDurableRateLimiter(env.RATE_LIMIT_DO, {
    limit: NEW_LOOKUPS_PER_HOUR,
    windowMs: 60 * 60 * 1000,
    label: "keyword-ideas-limit",
  });
  const beforeLookup = async () => {
    if (!(await allowLookup(`keyword-ideas:${input.organizationId}`))) {
      throw new AppError(
        "RATE_LIMITED",
        "Too many new keyword lookups this hour. Try again later.",
      );
    }
  };
  // The two sets are cached apart, so adding A-Z only looks up the letters.
  const suggest = (set: "starters" | "letters") =>
    fetchSuggestions(
      buildIdeaQueries(seed, languageCode, set),
      market,
      beforeLookup,
    );

  const [starters, letters, site] = await Promise.all([
    suggest("starters"),
    input.letters ? suggest("letters") : null,
    fetchSiteQueries(input.projectId, seed, languageCode),
  ]);
  const suggestions = [...starters.keywords, ...(letters?.keywords ?? [])];
  const failed = starters.failed + (letters?.failed ?? 0);
  if (failed > 0 && suggestions.length === 0 && site.queries.size === 0) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      "Google suggestions are not answering right now. Try again in a few minutes.",
    );
  }

  return {
    seed,
    ideas: mergeIdeas(suggestions, site.queries, languageCode),
    partial: failed > 0,
    siteData: site.siteData,
  };
}

/**
 * Pure: joins suggestions with the site's own queries. Keywords the site already
 * appears for come first, then Google's order. A Vietnamese query typed without
 * accents counts toward the accented keyword when only one fits.
 */
export function mergeIdeas(
  suggestions: string[],
  siteQueries: Map<string, SiteNumbers>,
  languageCode: string,
): KeywordIdea[] {
  const ideas = new Map<string, KeywordIdea>();
  const add = (keyword: string, suggested: boolean) => {
    if (!keyword || ideas.has(keyword)) return;
    ideas.set(keyword, {
      keyword,
      group: classifyIdea(keyword, languageCode),
      suggested,
      site: null,
    });
  };
  for (const suggestion of suggestions) add(normalizeKeyword(suggestion), true);

  // Null marks a spelling that fits several keywords ("ban ghe" is both "bàn ghế"
  // and "bán ghế"); its numbers stay on their own row instead of being guessed.
  const accentedByPlain = new Map<string, string | null>();
  if (languageCode === "vi") {
    for (const keyword of new Set([...ideas.keys(), ...siteQueries.keys()])) {
      const plain = stripVietnameseAccents(keyword);
      if (plain === keyword) continue;
      accentedByPlain.set(plain, accentedByPlain.has(plain) ? null : keyword);
    }
  }
  for (const [query, numbers] of siteQueries) {
    const keyword = accentedByPlain.get(query) ?? query;
    add(keyword, false);
    const idea = ideas.get(keyword);
    if (!idea) continue;
    idea.site = idea.site ? addSiteNumbers(idea.site, numbers) : numbers;
  }

  // Sorting is stable, so keywords without site data keep Google's order.
  return sortBy(
    [...ideas.values()],
    [(idea) => idea.site?.impressions ?? -1, "desc"],
  );
}

export const KeywordIdeasService = { explore } as const;
