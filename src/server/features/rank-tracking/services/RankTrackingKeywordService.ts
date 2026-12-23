import type { BillingCustomerContext } from "@/server/billing/subscription";
import { createSeoDataProvider } from "@/server/lib/seo-data";
import { resolveSerpSource } from "@/server/lib/seo-data/serp-source";
import { limitSerpDepth } from "@/shared/serp-source";
import {
  getKeywordDataProvider,
  resolveKeywordDataLanguage,
} from "@/shared/keyword-locations";
import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import { AppError } from "@/server/lib/errors";
import {
  estimateRankCheckCredits,
  devicesCount,
  isMatchCaseKeyword,
  MAX_KEYWORDS_PER_CONFIG,
  lowercaseKeyword,
} from "@/shared/rank-tracking";
import type { CopiedKeywordRow } from "@/server/features/rank-tracking/repositories/keywordQueries";

/**
 * The project-scoped config lookup every config-keyed operation starts with:
 * a config outside the project reads as not found.
 */
export async function getValidatedConfig(configId: string, projectId: string) {
  const config = await RankTrackingRepository.getConfigById({
    configId,
    projectId,
  });
  if (!config) {
    throw new AppError("INTERNAL_ERROR", "Rank tracking config not found");
  }
  return config;
}

// ---------------------------------------------------------------------------
// Keywords
// ---------------------------------------------------------------------------

async function addKeywords(
  configId: string,
  projectId: string,
  keywords: string[],
  // Keep each keyword exactly as typed instead of lowercasing it. Google can
  // serve a different results page for "Nodex" than for "nodex", so a cased
  // keyword is a separately tracked (and separately billed) search.
  matchCase = false,
) {
  const config = await getValidatedConfig(configId, projectId);

  // Filter out keywords that already exist for this config.
  // We must do this before inserting because onConflictDoNothing silently
  // skips duplicates but we pre-generate UUIDs — returning those phantom IDs
  // would cause the auto-check workflow to find no keywords and fail.
  const existing = await RankTrackingRepository.getKeywordsForConfig(configId);

  if (existing.length >= MAX_KEYWORDS_PER_CONFIG) {
    throw new AppError(
      "INTERNAL_ERROR",
      `Maximum ${MAX_KEYWORDS_PER_CONFIG} keywords per domain. Currently tracking ${existing.length}.`,
    );
  }

  const existingKeywords = new Set(existing.map((kw) => kw.keyword));
  const available = MAX_KEYWORDS_PER_CONFIG - existing.length;

  const seen = new Set<string>();
  const rows: Array<{ id: string; configId: string; keyword: string }> = [];
  for (const raw of keywords) {
    if (rows.length >= available) break;
    const trimmed = raw.trim();
    // Lowercase with the tracker's language: Turkish "İstanbul" and "KIRMIZI"
    // become "istanbul" and "kırmızı", not different words.
    const normalized = matchCase
      ? trimmed
      : lowercaseKeyword(trimmed, config.languageCode);
    if (
      normalized &&
      !seen.has(normalized) &&
      !existingKeywords.has(normalized) &&
      // Rows added before language-aware lowercasing used toLowerCase(), so a
      // re-add must not create a twin of that older row.
      (matchCase || !existingKeywords.has(trimmed.toLowerCase()))
    ) {
      seen.add(normalized);
      rows.push({ id: crypto.randomUUID(), configId, keyword: normalized });
    }
  }

  if (rows.length > 0) {
    await RankTrackingRepository.addKeywordsToConfig(rows);
  }

  return { added: rows.length, addedIds: rows.map((r) => r.id) };
}

async function removeKeywords(
  configId: string,
  projectId: string,
  keywordIds: string[],
) {
  await getValidatedConfig(configId, projectId);
  await RankTrackingRepository.removeKeywordsFromConfig(keywordIds, configId);
}

/**
 * Pin or unpin keywords of one tracker for everyone in the project. Ids that
 * belong to another tracker are ignored.
 */
async function setKeywordsPinned(
  configId: string,
  projectId: string,
  keywordIds: string[],
  pinned: boolean,
) {
  await getValidatedConfig(configId, projectId);
  const updatedIds = await RankTrackingRepository.setKeywordsPinned(
    [...new Set(keywordIds)],
    configId,
    pinned,
  );
  return { updated: updatedIds.length, updatedIds };
}

/**
 * The keyword rows a new tracker copies from another tracker in the same
 * project: same keywords, same match-case choice and pins, lowercased with the
 * new tracker's language. Search metrics are country-specific, so they are not
 * copied. Keywords past the per-tracker cap are counted in `notCopied`.
 */
async function prepareCopiedKeywords(input: {
  sourceConfigId: string;
  projectId: string;
  targetConfigId: string;
  targetLanguageCode: string;
  existingTargetKeywords: Array<{ keyword: string }>;
}): Promise<{ rows: CopiedKeywordRow[]; notCopied: number }> {
  // Project-scoped: another project's tracker reads as not found.
  const source = await getValidatedConfig(
    input.sourceConfigId,
    input.projectId,
  );
  if (source.id === input.targetConfigId) return { rows: [], notCopied: 0 };
  const sourceKeywords = await RankTrackingRepository.getKeywordsForConfig(
    source.id,
  );

  const existing = new Set(
    input.existingTargetKeywords.map((kw) => kw.keyword),
  );
  const seen = new Set<string>();
  const candidates: CopiedKeywordRow[] = [];
  for (const kw of sourceKeywords) {
    const matchCase = isMatchCaseKeyword(kw.keyword, source.languageCode);
    const keyword = matchCase
      ? kw.keyword
      : lowercaseKeyword(kw.keyword, input.targetLanguageCode);
    if (seen.has(keyword) || existing.has(keyword)) continue;
    seen.add(keyword);
    candidates.push({
      id: crypto.randomUUID(),
      configId: input.targetConfigId,
      keyword,
      pinnedAt: kw.pinnedAt,
    });
  }

  const available = Math.max(
    0,
    MAX_KEYWORDS_PER_CONFIG - input.existingTargetKeywords.length,
  );
  const rows = candidates.slice(0, available);
  return { rows, notCopied: candidates.length - rows.length };
}

// ---------------------------------------------------------------------------
// Keyword metrics (volume, difficulty, CPC)
// ---------------------------------------------------------------------------

const KEYWORD_OVERVIEW_BATCH_SIZE = 700;

async function refreshKeywordMetrics(
  configId: string,
  projectId: string,
  billingCustomer: BillingCustomerContext,
): Promise<{ updated: number }> {
  const config = await getValidatedConfig(configId, projectId);
  const keywords = await RankTrackingRepository.getKeywordsForConfig(configId);
  if (keywords.length === 0) return { updated: 0 };

  const client = createSeoDataProvider(billingCustomer);
  const now = new Date().toISOString();
  let updated = 0;

  // Countries Labs doesn't cover get volume/CPC from Google Ads (no KD).
  const useGoogleAds =
    getKeywordDataProvider(config.locationCode) === "google_ads";
  // The keyword-data APIs are case-insensitive and echo keywords back
  // lowercased, so ask in lowercase. A match-case keyword can sit next to its
  // lowercase twin; both then map to the same metrics row and the request
  // carries no duplicates.
  const lower = (text: string) => lowercaseKeyword(text, config.languageCode);

  for (let i = 0; i < keywords.length; i += KEYWORD_OVERVIEW_BATCH_SIZE) {
    const batch = keywords.slice(i, i + KEYWORD_OVERVIEW_BATCH_SIZE);
    const request = {
      keywords: [...new Set(batch.map((kw) => lower(kw.keyword)))],
      locationCode: config.locationCode,
      // A tracker can pair any SERP language with any country; the keyword-data
      // APIs only serve a country's own languages and reject anything else as a
      // charged task failure, so fall back to the country's default.
      languageCode: resolveKeywordDataLanguage(
        config.locationCode,
        config.languageCode,
      ),
    };

    // Build a lookup by lowercase keyword
    const metricsMap = new Map<
      string,
      {
        searchVolume: number | null;
        keywordDifficulty: number | null;
        cpc: number | null;
      }
    >();
    if (useGoogleAds) {
      const adsItems = await client.keywords.adsSearchVolume({
        ...request,
        creditFeature: "rank_tracking",
      });
      for (const item of adsItems) {
        if (!item.keyword) continue;
        metricsMap.set(lower(item.keyword), {
          searchVolume: item.search_volume ?? null,
          keywordDifficulty: null,
          cpc: item.cpc ?? null,
        });
      }
    } else {
      for (const item of await client.labs.keywordOverview(request)) {
        if (!item.keyword) continue;
        metricsMap.set(lower(item.keyword), {
          searchVolume: item.keyword_info?.search_volume ?? null,
          keywordDifficulty:
            item.keyword_properties?.keyword_difficulty ?? null,
          cpc: item.keyword_info?.cpc ?? null,
        });
      }
    }

    const updates = batch
      .map((kw) => {
        const metrics = metricsMap.get(lower(kw.keyword));
        if (!metrics) return null;
        return {
          id: kw.id,
          searchVolume: metrics.searchVolume,
          keywordDifficulty: metrics.keywordDifficulty,
          cpc: metrics.cpc,
          metricsFetchedAt: now,
        };
      })
      .filter((u): u is NonNullable<typeof u> => u !== null);

    if (updates.length > 0) {
      await RankTrackingRepository.updateKeywordMetrics(updates);
      updated += updates.length;
    }
  }

  return { updated };
}

// ---------------------------------------------------------------------------
// Cost estimation
// ---------------------------------------------------------------------------

async function estimateCost(configId: string, projectId: string) {
  const config = await getValidatedConfig(configId, projectId);
  const keywordCount =
    await RankTrackingRepository.getKeywordCountForConfig(configId);
  // Estimates the cost of a manual "check now", which always runs live.
  const source = await resolveSerpSource();
  const { costUsd, costCredits } = estimateRankCheckCredits(
    keywordCount,
    config.devices,
    limitSerpDepth(config.serpDepth, source),
    "live",
    source,
  );
  return {
    costUsd,
    costCredits,
    keywordCount,
    devicesCount: devicesCount(config.devices),
  };
}

export const RankTrackingKeywordService = {
  addKeywords,
  removeKeywords,
  setKeywordsPinned,
  prepareCopiedKeywords,
  refreshKeywordMetrics,
  estimateCost,
};
