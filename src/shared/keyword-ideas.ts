import { sortBy } from "remeda";

/** What a keyword idea is about, read from its own words. */
export const IDEA_GROUPS = [
  "question",
  "comparison",
  "buying",
  "other",
] as const;
export type IdeaGroup = (typeof IDEA_GROUPS)[number];

export interface KeywordIdea {
  keyword: string;
  group: IdeaGroup;
  /** Google suggested it, as opposed to it only being a query of this site. */
  suggested: boolean;
  /**
   * This site's own Search Console numbers for the keyword. Null when Search
   * Console returned no row, which also covers rare queries Google withholds.
   */
  site: { clicks: number; impressions: number; position: number } | null;
}

export type IdeaSiteData =
  | { state: "ready"; property: string; from: string; to: string }
  | { state: "not_connected" }
  | { state: "unavailable" };

export interface KeywordIdeasResult {
  seed: string;
  ideas: KeywordIdea[];
  /** Some lookups to Google failed, so suggestions are missing. */
  partial: boolean;
  siteData: IdeaSiteData;
}

/** "Giày cầu lông" to "giay cau long", how many Vietnamese searches are typed. */
export function stripVietnameseAccents(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replaceAll("đ", "d")
    .replaceAll("Đ", "D");
}

/** Words that say nothing about the topic on their own, Vietnamese and English. */
const FUNCTION_WORDS = new Set(
  (
    "bao bị các cách cái cho có của được đâu để đi gì hay hơn không khi là mấy một " +
    "nào nên nhiêu như nhất những ở sao tại thế thì trong từ và về với " +
    "a an and are at best by can do does for from how i in is it my near of on or " +
    "the to vs what when where which who why with without you your"
  ).split(" "),
);

const MIN_PHRASE_KEYWORDS = 3;
const MAX_PHRASE_WORDS = 3;
const SAME_PHRASE_SHARE = 0.8;

/**
 * Words that keep coming back next to the seed ("giá rẻ", "yonex"), most
 * frequent first. A phrase is dropped when a longer one covers nearly the same
 * keywords, so "tốt nhất" is listed once and not also as "tốt", and when it is
 * only function words.
 */
export function commonPhrases(
  keywords: readonly string[],
  seed: string,
  limit: number,
): Array<{ phrase: string; count: number }> {
  const seedWords = new Set(seed.toLowerCase().split(/\s+/));
  const counts = new Map<string, number>();
  for (const keyword of keywords) {
    const phrases = new Set<string>();
    let run: string[] = [];
    for (const word of [...keyword.split(/\s+/), ""]) {
      if (word !== "" && !seedWords.has(word)) {
        run.push(word);
        continue;
      }
      for (let start = 0; start < run.length; start++) {
        const longest = Math.min(MAX_PHRASE_WORDS, run.length - start);
        for (let length = 1; length <= longest; length++) {
          phrases.add(run.slice(start, start + length).join(" "));
        }
      }
      run = [];
    }
    for (const phrase of phrases) {
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
    }
  }

  const frequent = [...counts]
    .map(([phrase, count]) => ({ phrase, count }))
    .filter(
      ({ phrase, count }) =>
        count >= MIN_PHRASE_KEYWORDS &&
        phrase.length > 1 &&
        !phrase.split(" ").every((word) => FUNCTION_WORDS.has(word)),
    );
  const distinct = frequent.filter(
    (short) =>
      !frequent.some(
        (long) =>
          long.count >= short.count * SAME_PHRASE_SHARE &&
          long.phrase !== short.phrase &&
          containsPhrase(long.phrase, short.phrase),
      ),
  );
  return sortBy(
    distinct,
    [(entry) => entry.count, "desc"],
    [(entry) => entry.phrase, "asc"],
  ).slice(0, limit);
}

/** The words of a search that carry its topic, lowercased. */
function topicWords(text: string): string[] {
  const words = splitWords(text);
  const topic = words.filter((word) => !FUNCTION_WORDS.has(word));
  return topic.length > 0 ? topic : words;
}

function splitWords(text: string): string[] {
  return (
    text
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

/**
 * Prepares a text to be asked which searches it covers. A search typed without
 * Vietnamese accents matches accented text; an accented one needs its accents.
 */
export function createTopicMatcher(text: string): (query: string) => boolean {
  const words = new Set(splitWords(text));
  const plainWords = new Set([...words].map(stripVietnameseAccents));
  return (query) =>
    topicWords(query).every(
      (word) =>
        words.has(word) ||
        (stripVietnameseAccents(word) === word && plainWords.has(word)),
    );
}

/** Whole-word match, so "giá" does not match "giáo". */
export function containsPhrase(keyword: string, phrase: string): boolean {
  return ` ${keyword} `.includes(` ${phrase} `);
}
