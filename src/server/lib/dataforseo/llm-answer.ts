import type { fetchLlmResponse } from "@/server/lib/dataforseo/ai";
import type { LlmResponseResult } from "@/server/lib/dataforseoLlmSchemas";
import {
  blankCitationLinks,
  collectCitations,
  type AiAnswer,
  type AiAnswerCitation,
  type AiAnswerRequest,
} from "@/server/lib/seo-data/ai-answer";
import { AppError } from "@/server/lib/errors";
import type { PromptExplorerModel } from "@/types/schemas/ai-search";

type LlmResponsesInput = Parameters<typeof fetchLlmResponse>[0];

// DataForSEO's Claude catalog caps at the 4.0 family (no Sonnet 4.5+ yet).
const MODEL_NAMES: Record<LlmResponsesInput["modelSlug"], string> = {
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
const MAX_OUTPUT_TOKENS = 4096;

function isLlmResponsesEngine(
  engine: PromptExplorerModel,
): engine is LlmResponsesInput["modelSlug"] {
  return engine in MODEL_NAMES;
}

export function toLlmResponsesInput(input: AiAnswerRequest): LlmResponsesInput {
  if (!isLlmResponsesEngine(input.engine)) {
    throw new AppError(
      "AI_SOURCE_MISSING",
      `DataForSEO cannot answer for ${input.engine}`,
    );
  }
  // DataForSEO lists the countries it accepts for Claude and Perplexity, and
  // Vietnam is not one of them.
  const countryRefused =
    input.countryCode === "VN" &&
    (input.engine === "claude" || input.engine === "perplexity");
  return {
    modelSlug: input.engine,
    modelName: MODEL_NAMES[input.engine],
    userPrompt: input.prompt,
    webSearch: input.webSearch,
    webSearchCountryCode: countryRefused ? undefined : input.countryCode,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  };
}

export function llmResponseToAnswer(response: LlmResponseResult): AiAnswer {
  const text = extractLlmResponseText(response);
  return {
    shown: true,
    text,
    plainText: blankCitationLinks(text),
    modelName: response.model_name ?? null,
    citations: extractCitations(response),
    fanOutQueries: response.fan_out_queries ?? [],
    webSearch: response.web_search ?? false,
    outputTokens: response.output_tokens ?? null,
  };
}

function messageSections(response: LlmResponseResult) {
  return (response.items ?? [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.sections ?? []);
}

/** Visible answer text: every message section, reasoning items skipped. */
function extractLlmResponseText(response: LlmResponseResult): string {
  return messageSections(response)
    .map((section) => section.text ?? "")
    .filter((text) => text.length > 0)
    .join("\n\n")
    .trim();
}

/**
 * DataForSEO annotations are untyped `{ title, url }` reference objects
 * (AnnotationInfo): there is no citation-type discriminator to filter on.
 */
export function extractCitations(
  response: LlmResponseResult,
): AiAnswerCitation[] {
  return collectCitations(
    messageSections(response).flatMap((section) => section.annotations ?? []),
  );
}
