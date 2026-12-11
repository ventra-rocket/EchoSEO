/** Most keywords one import takes; stats for them are fetched in one call. */
export const MAX_IMPORT_KEYWORDS = 2000;

/**
 * One keyword per line. A pasted CSV keeps its first column, and a header
 * named "keyword" is skipped.
 */
export function parseKeywordList(text: string): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const keyword = (line.split(/[,\t]/)[0] ?? "")
      .trim()
      .replace(/^"(.*)"$/, "$1")
      .trim();
    const key = keyword.toLocaleLowerCase();
    if (!keyword || key === "keyword" || key === "keywords" || seen.has(key)) {
      continue;
    }
    seen.add(key);
    keywords.push(keyword);
  }
  return keywords;
}
