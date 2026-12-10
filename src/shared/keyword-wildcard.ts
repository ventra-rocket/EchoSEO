import { isLabsLocationCode } from "@/shared/keyword-locations";

/**
 * Wildcard seeds like "best * for dogs", where `*` stands for any word or
 * words. Research searches DataForSEO for the longest literal stretch (the
 * anchor) and keeps only keywords that match the whole pattern.
 */
export function hasKeywordWildcard(seed: string): boolean {
  return seed.includes("*");
}

/** The longest stretch of text between wildcards, e.g. "for dogs". */
export function wildcardAnchor(seed: string): string {
  return seed
    .split("*")
    .map((part) => part.trim().replace(/\s+/g, " "))
    .reduce((longest, part) => (part.length > longest.length ? part : longest));
}

type KeywordWildcardProblem = "missing_anchor" | "unsupported_location";

/** Why a wildcard seed can't be researched, or null when it can. */
export function keywordWildcardProblem(
  seed: string,
  locationCode: number,
): KeywordWildcardProblem | null {
  if (!hasKeywordWildcard(seed)) return null;
  if (!wildcardAnchor(seed)) return "missing_anchor";
  // Pattern filtering runs on Labs keyword suggestions; Google-Ads-served
  // countries have no equivalent endpoint.
  if (!isLabsLocationCode(locationCode)) return "unsupported_location";
  return null;
}
