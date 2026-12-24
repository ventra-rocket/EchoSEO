import { safeHostname, safeHttpUrl } from "@/server/features/ai-search/safeUrl";
import type {
  PromptExplorerModel,
  WebSearchCountryCode,
} from "@/types/schemas/ai-search";

export type AiAnswerRequest = {
  engine: PromptExplorerModel;
  prompt: string;
  webSearch: boolean;
  countryCode?: WebSearchCountryCode;
};

export type AiAnswerCitation = {
  url: string;
  domain: string | null;
  title: string | null;
};

/** One engine's answer, in the same shape whichever source asked it. */
export type AiAnswer = {
  /** False when the engine shows no answer, like a search without AI Overview. */
  shown: boolean;
  /** Markdown, for display. */
  text: string;
  /** The words a reader sees, without citation chips, for finding brands. */
  plainText: string;
  modelName: string | null;
  citations: AiAnswerCitation[];
  fanOutQueries: string[];
  webSearch: boolean;
  outputTokens: number | null;
};

const MAX_CITATIONS = 25;

/** Drops what engines append to the pages they cite, so repeats match. */
function cleanCitationUrl(url: string): string {
  const parsed = new URL(url);
  if (parsed.hash.startsWith("#:~:")) parsed.hash = "";
  else if (!parsed.searchParams.has("utm_source")) return url;
  parsed.searchParams.delete("utm_source");
  return parsed.href;
}

/**
 * Unique cited pages in the engine's order. Models can be coaxed into emitting
 * `javascript:` URLs, and these are rendered as links, so only http(s) passes.
 */
export function collectCitations(
  references: { url?: string | null; title?: string | null }[],
): AiAnswerCitation[] {
  const byUrl = new Map<string, AiAnswerCitation>();
  for (const reference of references) {
    const safe = safeHttpUrl(reference.url);
    if (!safe) continue;
    const url = cleanCitationUrl(safe);
    if (byUrl.has(url)) continue;
    byUrl.set(url, {
      url,
      domain: safeHostname(url),
      title: reference.title ?? null,
    });
  }
  return [...byUrl.values()].slice(0, MAX_CITATIONS);
}

const DOMAIN_LINK =
  /\[(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}\]\(https?:\/\/[^\s)]+\)/giu;

/**
 * Blanks citation links labelled with the site's domain, like
 * "[acme.com](https://acme.com/a)". They show that a page was cited, not that
 * the answer names the brand. Keeps the length so offsets stay valid.
 */
export function blankCitationLinks(markdown: string): string {
  return markdown.replace(DOMAIN_LINK, (link) => " ".repeat(link.length));
}
