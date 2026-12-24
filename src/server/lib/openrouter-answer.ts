/**
 * Answers from the ChatGPT, Claude, Gemini and Perplexity model APIs through
 * OpenRouter, with web search. Paid per answer, without a subscription.
 */
import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import { getRequiredEnvValue } from "@/server/lib/runtime-env";
import {
  blankCitationLinks,
  collectCitations,
  type AiAnswer,
  type AiAnswerRequest,
} from "@/server/lib/seo-data/ai-answer";
import type { PromptExplorerModel } from "@/types/schemas/ai-search";

const CHAT_COMPLETIONS_URL = "https://openrouter.ai/api/v1/chat/completions";
const ANSWER_TIMEOUT_MS = 180_000;
/** Includes the model's hidden reasoning, so it leaves room for the answer. */
const MAX_COMPLETION_TOKENS = 6_000;
const MAX_SEARCHES = 2;

/**
 * The small model of each family: the web search is most of the price. The
 * `~…-latest` slugs follow new releases, and every answer stores the model
 * that wrote it.
 */
const MODELS: Partial<Record<PromptExplorerModel, string>> = {
  chat_gpt: "~openai/gpt-luna-latest",
  claude: "~anthropic/claude-haiku-latest",
  gemini: "~google/gemini-flash-latest",
  perplexity: "perplexity/sonar",
};

function userLocation(input: AiAnswerRequest) {
  if (!input.countryCode) return undefined;
  // Anthropic fails the request on a country it does not know, and publishes no
  // list, so Vietnam is given by time zone.
  return input.engine === "claude" && input.countryCode === "VN"
    ? { type: "approximate", timezone: "Asia/Ho_Chi_Minh" }
    : { type: "approximate", country: input.countryCode };
}

function requestBody(input: AiAnswerRequest) {
  const model = MODELS[input.engine];
  if (!model) {
    throw new AppError(
      "AI_SOURCE_MISSING",
      `OpenRouter cannot answer for ${input.engine}`,
    );
  }
  const body = {
    model,
    messages: [{ role: "user", content: input.prompt }],
    max_completion_tokens: MAX_COMPLETION_TOKENS,
  };
  // Perplexity models always search on their own.
  if (input.engine === "perplexity") return body;
  return {
    ...body,
    reasoning: { effort: "low" },
    ...(input.webSearch
      ? {
          tools: [
            {
              type: "openrouter:web_search",
              parameters: {
                max_uses: MAX_SEARCHES,
                user_location: userLocation(input),
              },
            },
          ],
        }
      : {}),
  };
}

const errorSchema = z.object({
  code: z.union([z.number(), z.string()]).nullish(),
  message: z.string().nullish(),
});

const responseSchema = z.object({
  error: errorSchema.nullish(),
  model: z.string().nullish(),
  choices: z
    .array(
      z.object({
        error: errorSchema.nullish(),
        message: z
          .object({
            content: z.string().nullish(),
            annotations: z
              .array(
                z.object({
                  url_citation: z
                    .object({
                      url: z.string().nullish(),
                      title: z.string().nullish(),
                      uncited: z.boolean().nullish(),
                    })
                    .nullish(),
                }),
              )
              .nullish(),
          })
          .nullish(),
      }),
    )
    .nullish(),
  usage: z
    .object({
      completion_tokens: z.number().nullish(),
      server_tool_use_details: z
        .object({ web_search_requests: z.number().nullish() })
        .nullish(),
    })
    .nullish(),
});

function toAppError(status: number, message: string): AppError {
  const text = `OpenRouter ${status}: ${message}`;
  const details = { provider: "openrouter", httpStatus: String(status) };
  // A 403 is either a key over its spend limit or one refused prompt.
  if (
    status === 401 ||
    status === 402 ||
    (status === 403 && /limit/i.test(message))
  ) {
    return new AppError("DATA_SOURCE_REJECTED", text, details);
  }
  return new AppError(
    status === 429 ? "RATE_LIMITED" : "UPSTREAM_UNAVAILABLE",
    text,
    details,
  );
}

/** Asks once. A failed request may already be charged, so it is not repeated. */
export async function fetchOpenRouterAnswer(
  input: AiAnswerRequest,
): Promise<AiAnswer> {
  const body = requestBody(input);
  const apiKey = await getRequiredEnvValue("OPENROUTER_API_KEY");
  let response: Response;
  let json: unknown;
  try {
    response = await fetch(CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
    });
    json = await response.json();
  } catch (error) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `OpenRouter request failed: ${error instanceof Error ? error.message : String(error)}`,
      { provider: "openrouter" },
    );
  }

  const parsed = responseSchema.safeParse(json);
  const choice = parsed.data?.choices?.[0];
  // A model that fails while writing is reported inside a 200 response.
  const failure = parsed.data?.error ?? choice?.error;
  if (!response.ok || failure) {
    throw toAppError(
      response.ok ? Number(failure?.code) || 502 : response.status,
      failure?.message ?? "no reason given",
    );
  }
  const text = choice?.message?.content?.trim() ?? "";
  if (!parsed.success || text.length === 0) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `OpenRouter returned no answer for ${input.engine}`,
      { provider: "openrouter" },
    );
  }

  const citations = collectCitations(
    (choice?.message?.annotations ?? []).flatMap(({ url_citation }) =>
      url_citation && !url_citation.uncited ? [url_citation] : [],
    ),
  );
  const { usage } = parsed.data;
  return {
    shown: true,
    text,
    plainText: blankCitationLinks(text),
    modelName: parsed.data.model ?? null,
    citations,
    fanOutQueries: [],
    webSearch:
      citations.length > 0 ||
      (usage?.server_tool_use_details?.web_search_requests ?? 0) > 0,
    outputTokens: usage?.completion_tokens ?? null,
  };
}
