import { sort } from "remeda";
import { parse } from "tldts";
import type { LlmResponseResult } from "@/server/lib/dataforseoLlmSchemas";
import {
  extractCitations,
  extractLlmResponseText,
} from "@/server/features/ai-search/services/llmResponses";

/** A brand an answer is matched against: the project's own or a competitor. */
export type AiVisibilityBrand = {
  name: string;
  domain: string;
  aliases: string[];
  own: boolean;
};

export type AiVisibilityCitation = {
  url: string;
  domain: string;
  title: string | null;
  position: number;
};

export type AiVisibilityMatch = {
  name: string;
  domain: string;
  own: boolean;
  mentioned: boolean;
  cited: boolean;
  firstMention: number | null;
};

type ParsedAiVisibilityAnswer = {
  answerText: string;
  modelName: string | null;
  citations: AiVisibilityCitation[];
  matches: AiVisibilityMatch[];
};

function bareHost(value: string): string {
  return value.toLowerCase().replace(/^www\./, "");
}

/** True when `hostname` is `domain` or one of its subdomains. */
export function isOwnedDomain(hostname: string, domain: string): boolean {
  const host = bareHost(hostname);
  const owned = bareHost(domain);
  return owned.length > 0 && (host === owned || host.endsWith(`.${owned}`));
}

const URL_OR_EMAIL =
  /(?:https?:\/\/|www\.)[^\s<>()]+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu;

/**
 * Character spans in `text` where any of `names` appears as a whole word,
 * case-insensitively and regardless of Unicode normalization (so "Phở Hùng"
 * typed precomposed matches a decomposed answer). URLs and emails are blanked
 * first: a citation link is not a textual mention, and is counted as `cited`
 * instead. Spans address the original string; overlapping matches collapse to
 * the outermost one.
 */
export function findMentionSpans(
  text: string,
  names: string[],
): { start: number; end: number }[] {
  const prose = text.replace(URL_OR_EMAIL, (value) => " ".repeat(value.length));
  // Normalize per character while recording where each normalized code unit
  // came from, so a match maps back to original UTF-16 offsets.
  let normalized = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let offset = 0;
  for (const character of prose) {
    const decomposed = character.normalize("NFD");
    normalized += decomposed;
    for (let i = 0; i < decomposed.length; i++) {
      starts.push(offset);
      ends.push(offset + character.length);
    }
    offset += character.length;
  }

  const found = new Map<string, { start: number; end: number }>();
  const uniqueNames = new Set(
    names.map((name) => name.trim()).filter((name) => name.length >= 2),
  );
  for (const name of uniqueNames) {
    const escaped = name
      .normalize("NFD")
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\s+/g, "\\s+");
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{M}\\p{N}_])${escaped}(?![\\p{L}\\p{M}\\p{N}_])`,
      "giu",
    );
    for (const match of normalized.matchAll(pattern)) {
      const index = match.index;
      const start = starts[index];
      const end = ends[index + match[0].length - 1];
      found.set(`${start}:${end}`, { start, end });
    }
  }

  const spans = sort(
    [...found.values()],
    (a, b) => a.start - b.start || b.end - a.end,
  );
  return spans.filter(
    (span, index) =>
      !spans
        .slice(0, index)
        .some((other) => other.start <= span.start && other.end >= span.end),
  );
}

/** "acme.com" → "acme"; subdomains and non-domains → null. */
function domainStem(value: string): string | null {
  const { hostname, domain, domainWithoutSuffix } = parse(value);
  if (!hostname || !domain) return null;
  return bareHost(hostname) === domain ? domainWithoutSuffix : null;
}

/**
 * Text that names the brand: its name, aliases and domain. A brand whose name
 * is its own domain ("acme.com") is usually written bare in prose ("Acme"),
 * so the stem counts too — but only then, since the stem of an unrelated
 * domain ("best.com") is often an ordinary word.
 */
function brandNames(brand: AiVisibilityBrand): string[] {
  const names = [brand.name, brand.domain, ...brand.aliases];
  const stem = domainStem(brand.name);
  if (stem && stem === domainStem(brand.domain)) names.push(stem);
  return names;
}

/**
 * A brand is mentioned when its name, alias or domain appears in the answer
 * prose, and cited when the answer cites a page on its domain. A generic brand
 * name can match something else; aliases are the user's way to be precise.
 */
export function matchBrand(
  answer: { answerText: string; citations: { domain: string }[] },
  brand: AiVisibilityBrand,
): AiVisibilityMatch {
  const spans = findMentionSpans(answer.answerText, brandNames(brand));
  return {
    name: brand.name,
    domain: brand.domain,
    own: brand.own,
    mentioned: spans.length > 0,
    cited: answer.citations.some((citation) =>
      isOwnedDomain(citation.domain, brand.domain),
    ),
    firstMention: spans[0]?.start ?? null,
  };
}

/** Whether a prompt itself names the project's brand (a branded query). */
export function isBrandedPrompt(
  prompt: string,
  brand: AiVisibilityBrand,
): boolean {
  return findMentionSpans(prompt, brandNames(brand)).length > 0;
}

/**
 * Turns one LLM Responses payload into the stored answer: visible text, the
 * cited pages in the engine's order, and every brand's result. Null bytes are
 * stripped because D1 rejects them in TEXT bindings.
 */
export function parseAiVisibilityAnswer(
  response: LlmResponseResult,
  brands: AiVisibilityBrand[],
): ParsedAiVisibilityAnswer {
  const answerText = stripNul(extractLlmResponseText(response));
  const citations: AiVisibilityCitation[] = [];
  for (const citation of extractCitations(response)) {
    if (!citation.domain) continue;
    citations.push({
      url: stripNul(citation.url),
      domain: bareHost(citation.domain),
      title: citation.title ? stripNul(citation.title) : null,
      position: citations.length + 1,
    });
  }
  const parsed = { answerText, citations };
  return {
    answerText,
    modelName: response.model_name ?? null,
    citations,
    matches: brands.map((brand) => matchBrand(parsed, brand)),
  };
}

function stripNul(value: string): string {
  return value.replaceAll("\0", "");
}
