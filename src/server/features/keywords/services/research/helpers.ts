import type { KeywordIntent, KeywordResearchRow } from "@/types/keywords";

export type EnrichedKeyword = KeywordResearchRow;
export function normalizeIntent(raw: string | null | undefined): KeywordIntent {
  if (!raw) return "unknown";
  const value = raw.toLowerCase();
  if (value.includes("inform")) return "informational";
  if (value.includes("commerc")) return "commercial";
  if (value.includes("transact")) return "transactional";
  if (value.includes("navig")) return "navigational";
  return "unknown";
}

/** Interleave two source rankings without letting either fill the whole limit. */
export function interleaveKeywordRows(
  first: EnrichedKeyword[],
  second: EnrichedKeyword[],
  limit: number,
): EnrichedKeyword[] {
  const result: EnrichedKeyword[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < Math.max(first.length, second.length); index++) {
    for (const source of [first, second]) {
      const row = source[index];
      if (!row || seen.has(row.keyword) || result.length >= limit) continue;
      seen.add(row.keyword);
      result.push(row);
    }
    if (result.length >= limit) break;
  }
  return result;
}
