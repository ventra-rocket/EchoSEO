import { containsPhrase, type IdeaGroup } from "@/shared/keyword-ideas";

/**
 * What to ask Google autocomplete for one seed, and how to read the answers.
 *
 * `{}` marks where the seed goes. Languages without an entry still get the
 * plain seed and the A-Z lookups. The starter set stays under 20 lookups: a free
 * Cloudflare plan allows 50 outgoing requests per page request, and Search
 * Console and the cache need some of them.
 */
interface IdeaLanguage {
  starters: string[];
  letters: string;
  questionStarts: string[];
  questionPhrases: string[];
  comparison: string[];
  buying: string[];
}

const LANGUAGES: Record<string, IdeaLanguage> = {
  vi: {
    starters: [
      "{} là gì",
      "{} nào",
      "{} bao nhiêu",
      "{} ở đâu",
      "cách {}",
      "có nên {}",
      "tại sao {}",
      "{} so với",
      "{} hay",
      "{} cho",
      "{} giá",
      "{} tốt nhất",
      "mua {}",
      "review {}",
    ],
    // Vietnamese words do not start with f, j, w or z.
    letters: "abcdđeghiklmnopqrstuvxy",
    questionStarts: ["cách", "có nên", "làm sao", "làm thế nào"],
    questionPhrases: [
      "gì",
      "nào",
      "bao nhiêu",
      "bao lâu",
      "ở đâu",
      "khi nào",
      "tại sao",
      "vì sao",
      "thế nào",
      "mấy",
    ],
    comparison: ["so với", "so sánh", "vs", "khác nhau"],
    buying: [
      "giá",
      "mua",
      "bán",
      "rẻ",
      "tốt nhất",
      "review",
      "đánh giá",
      "chính hãng",
      "khuyến mãi",
      "sale",
      "top",
      "uy tín",
    ],
  },
  en: {
    starters: [
      "what is {}",
      "how to {}",
      "how {}",
      "why {}",
      "which {}",
      "where {}",
      "can {}",
      "{} for",
      "{} with",
      "{} without",
      "{} vs",
      "{} or",
      "{} near",
      "{} price",
      "best {}",
    ],
    letters: "abcdefghijklmnopqrstuvwxyz",
    questionStarts: [
      "what",
      "how",
      "why",
      "which",
      "where",
      "when",
      "who",
      "can",
      "is",
      "are",
      "do",
      "does",
      "should",
    ],
    questionPhrases: [],
    comparison: [
      "vs",
      "versus",
      "or",
      "alternative",
      "alternatives",
      "compared",
    ],
    buying: [
      "best",
      "buy",
      "price",
      "prices",
      "cheap",
      "cost",
      "review",
      "reviews",
      "sale",
      "top",
      "near me",
      "deals",
      "discount",
    ],
  },
};

const LATIN_LETTERS = "abcdefghijklmnopqrstuvwxyz";

type IdeaQuerySet = "starters" | "letters";

export function buildIdeaQueries(
  seed: string,
  languageCode: string,
  set: IdeaQuerySet,
): string[] {
  const language = LANGUAGES[languageCode];
  if (set === "letters") {
    return Array.from(language?.letters ?? LATIN_LETTERS).map(
      (letter) => `${seed} ${letter}`,
    );
  }
  return [
    seed,
    ...(language?.starters ?? []).map((template) =>
      template.replace("{}", seed),
    ),
  ];
}

export function classifyIdea(keyword: string, languageCode: string): IdeaGroup {
  const language = LANGUAGES[languageCode];
  if (!language) return "other";
  const has = (phrases: string[]) =>
    phrases.some((phrase) => containsPhrase(keyword, phrase));
  if (
    language.questionStarts.some((start) => keyword.startsWith(`${start} `)) ||
    has(language.questionPhrases) ||
    (languageCode === "vi" && / có .*không$/.test(` ${keyword}`))
  ) {
    return "question";
  }
  if (has(language.comparison)) return "comparison";
  return has(language.buying) ? "buying" : "other";
}
