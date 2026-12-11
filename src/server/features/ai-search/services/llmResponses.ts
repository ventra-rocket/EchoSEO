import type { LlmResponseResult } from "@/server/lib/dataforseoLlmSchemas";
import { safeHostname, safeHttpUrl } from "@/server/features/ai-search/safeUrl";
import type {
  PromptExplorerCitation,
  PromptExplorerModel,
} from "@/types/schemas/ai-search";

/**
 * Request settings and parsing shared by Prompt Explorer and prompt tracking:
 * both ask the same DataForSEO LLM Responses models and read the same payload.
 */

// DataForSEO's Claude catalog caps at the 4.0 family (no Sonnet 4.5+ yet).
export const LLM_RESPONSE_MODEL_NAMES: Record<PromptExplorerModel, string> = {
  chat_gpt: "gpt-5",
  claude: "claude-sonnet-4-0",
  gemini: "gemini-2.5-pro",
  perplexity: "sonar-reasoning-pro",
};

/**
 * Hard cap on response length. Set to the DataForSEO per-call maximum because
 * reasoning models (gpt-5, gemini-2.5-pro) count hidden chain-of-thought
 * tokens against this budget — at 1024 ChatGPT regularly burns the whole
 * budget on reasoning and returns a near-empty visible message.
 */
export const LLM_RESPONSE_MAX_OUTPUT_TOKENS = 4096;

/** Visible answer text: every message section, reasoning items skipped. */
export function extractLlmResponseText(response: LlmResponseResult): string {
  const textParts: string[] = [];
  for (const item of response.items ?? []) {
    if (item.type !== "message") continue;
    for (const section of item.sections ?? []) {
      if (typeof section.text === "string" && section.text.length > 0) {
        textParts.push(section.text);
      }
    }
  }
  return textParts.join("\n\n").trim();
}

export function extractCitations(
  response: LlmResponseResult,
): PromptExplorerCitation[] {
  const seen = new Set<string>();
  const citations: PromptExplorerCitation[] = [];

  for (const item of response.items ?? []) {
    if (item.type !== "message") continue;
    for (const section of item.sections ?? []) {
      for (const annotation of section.annotations ?? []) {
        // DataForSEO annotations are untyped `{ title, url }` reference
        // objects (AnnotationInfo) — there is no citation-type discriminator
        // to filter on. Guard on URL safety only: LLMs can be coaxed into
        // emitting `javascript:` payloads, and we render these as <a href>.
        const safeUrl = safeHttpUrl(annotation.url);
        if (!safeUrl || seen.has(safeUrl)) continue;
        seen.add(safeUrl);
        citations.push({
          url: safeUrl,
          domain: safeHostname(safeUrl),
          title: annotation.title ?? null,
          matchedBrand: false,
        });
      }
    }
  }

  return citations.slice(0, 25);
}
