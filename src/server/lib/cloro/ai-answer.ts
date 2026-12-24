/**
 * Answers from ChatGPT, Gemini, Google AI Overview and Google AI Mode as a
 * signed-out visitor sees them, read by cloro.dev.
 */
import { z } from "zod";
import { requestCloro } from "@/server/lib/cloro/client";
import { AppError } from "@/server/lib/errors";
import {
  collectCitations,
  type AiAnswer,
  type AiAnswerRequest,
} from "@/server/lib/seo-data/ai-answer";
import type { PromptExplorerModel } from "@/types/schemas/ai-search";

/** An AI Overview can take two minutes, and Cloro retries slow attempts itself. */
const ANSWER_TIMEOUT_MS = 240_000;
/** Cloro needs a country for every request. */
const DEFAULT_COUNTRY = "US";
/**
 * An engine that declines still answers with a short stock sentence and no
 * sources (cloro.com/docs/guides/error-handling). Counting it as an answer
 * would record the brand as not mentioned.
 */
const STOCK_ANSWER_MAX_LENGTH = 160;

const referenceSchema = z.object({
  url: z.string().nullish(),
  label: z.string().nullish(),
});

const answerSchema = z.object({
  text: z.string().nullish(),
  markdown: z.string().nullish(),
  model: z.string().nullish(),
  sources: z.array(referenceSchema).nullish(),
  citationPills: z.array(referenceSchema).nullish(),
  searchQueries: z.array(z.string()).nullish(),
});

const responseSchema = z.object({
  success: z.literal(true),
  result: answerSchema.extend({ aioverview: answerSchema.nullish() }),
});

function requestFor(input: AiAnswerRequest): { path: string; body: unknown } {
  const country = input.countryCode ?? DEFAULT_COUNTRY;
  const include = { markdown: true };
  const byEngine: Partial<
    Record<PromptExplorerModel, { path: string; body: unknown }>
  > = {
    chat_gpt: {
      path: "/v1/monitor/chatgpt",
      body: {
        prompt: input.prompt,
        country,
        include: { ...include, searchQueries: true },
        ...(input.webSearch ? {} : { disableWebSearch: true }),
      },
    },
    gemini: {
      path: "/v1/monitor/gemini",
      body: { prompt: input.prompt, country, include },
    },
    google_ai_mode: {
      path: "/v1/monitor/aimode",
      body: { prompt: input.prompt, country, include },
    },
    google_ai_overview: {
      path: "/v1/monitor/google",
      body: { query: input.prompt, country, include: { aioverview: include } },
    },
  };
  const request = byEngine[input.engine];
  if (!request) {
    throw new AppError(
      "AI_SOURCE_MISSING",
      `Cloro cannot answer for ${input.engine}`,
    );
  }
  return request;
}

export async function fetchCloroAnswer(
  input: AiAnswerRequest,
): Promise<AiAnswer> {
  const { path, body } = requestFor(input);
  const json = await requestCloro("POST", path, body, ANSWER_TIMEOUT_MS);
  const parsed = responseSchema.safeParse(json);
  if (!parsed.success) {
    throw new AppError("INTERNAL_ERROR", "Cloro returned an invalid AI answer");
  }
  const { aioverview, ...page } = parsed.data.result;
  const isOverview = input.engine === "google_ai_overview";
  const answer = isOverview ? aioverview : page;
  const plainText = (answer?.text ?? answer?.markdown ?? "").trim();
  const citations = collectCitations(
    [...(answer?.sources ?? []), ...(answer?.citationPills ?? [])].map(
      ({ url, label }) => ({ url, title: label }),
    ),
  );

  // Google decides per search whether to show an AI Overview.
  const shown = !isOverview || plainText.length > 0;
  const isStockAnswer =
    input.webSearch &&
    citations.length === 0 &&
    plainText.length < STOCK_ANSWER_MAX_LENGTH;
  if (shown && (plainText.length === 0 || isStockAnswer)) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `Cloro: ${input.engine} returned no real answer`,
      { provider: "cloro" },
    );
  }
  return {
    shown,
    text: answer?.markdown?.trim() || plainText,
    plainText,
    modelName: answer?.model ?? null,
    citations,
    fanOutQueries: answer?.searchQueries ?? [],
    webSearch: input.engine !== "chat_gpt" || input.webSearch,
    outputTokens: null,
  };
}
