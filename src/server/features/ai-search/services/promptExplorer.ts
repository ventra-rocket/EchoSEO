import { waitUntil } from "cloudflare:workers";
import type { BillingCustomerContext } from "@/server/billing/subscription";
import {
  createSeoDataProvider,
  type SeoDataProvider,
} from "@/server/lib/seo-data";
import type { AiAnswer } from "@/server/lib/seo-data/ai-answer";
import { resolveAiEngineSources } from "@/server/lib/seo-data/ai-source";
import type { AiAnswerSource } from "@/shared/ai-answer-source";
import { AppError } from "@/server/lib/errors";
import type { ErrorCode } from "@/shared/error-codes";
import { buildCacheKey, getCached, setCached } from "@/server/lib/r2-cache";
import {
  promptExplorerModelResultSchema,
  type PromptExplorerInput,
  type PromptExplorerModel,
  type PromptExplorerModelResult,
  type PromptExplorerResult,
} from "@/types/schemas/ai-search";

/**
 * Prompt Explorer asks one prompt across the chosen AI engines and renders
 * the answers side by side. Each (prompt, model) tuple is cached in R2 for 7
 * days because LLM responses are expensive and reasonably stable over short
 * windows.
 *
 * Per-model errors are isolated: a Claude API failure must not prevent
 * ChatGPT/Gemini/Perplexity results from rendering. We use Promise.allSettled
 * to enforce that.
 */

/** LLM responses are stable enough for a 7-day cache. */
const PROMPT_RESPONSE_TTL_SECONDS = 7 * 24 * 60 * 60;

export async function explorePrompt(
  input: PromptExplorerInput,
  billingCustomer: BillingCustomerContext,
): Promise<PromptExplorerResult> {
  const provider = createSeoDataProvider(billingCustomer);
  const sources = await resolveAiEngineSources(billingCustomer.organizationId);
  const highlightBrand = input.highlightBrand?.trim() || null;

  // Dedupe models so a request like ["claude","claude"] doesn't fan out to two
  // paid upstream calls for the same answer.
  const uniqueModels = Array.from(new Set(input.models));

  const settled = await Promise.allSettled(
    uniqueModels.map((model) =>
      runModel({
        model,
        input,
        highlightBrand,
        billingCustomer,
        provider,
        source: sources[model],
      }),
    ),
  );

  // An account failure behind every answer gets its own clear message. When
  // only some models hit one, the others' answers are still worth showing.
  if (settled.every((result) => result.status === "rejected")) {
    for (const { reason } of settled) {
      if (isAccountFailure(reason)) throw reason;
    }
  }

  const results: PromptExplorerModelResult[] = settled.map(
    (settledResult, index) => {
      const model = uniqueModels[index];
      if (settledResult.status === "fulfilled") return settledResult.value;
      return mapErrorToResult(model, settledResult.reason);
    },
  );

  return {
    prompt: input.prompt,
    highlightBrand,
    fetchedAt: new Date().toISOString(),
    results,
  };
}

type RunModelArgs = {
  model: PromptExplorerModel;
  input: PromptExplorerInput;
  highlightBrand: string | null;
  billingCustomer: BillingCustomerContext;
  provider: SeoDataProvider;
  source: AiAnswerSource | undefined;
};

async function runModel(
  args: RunModelArgs,
): Promise<PromptExplorerModelResult> {
  const { source } = args;
  if (!source) throw new AppError("AI_SOURCE_MISSING");
  const cacheKey = await buildCacheKey("ai-search:prompt-response", {
    organizationId: args.billingCustomer.organizationId,
    projectId: args.input.projectId,
    model: args.model,
    source,
    // Collapse only whitespace differences. Casing is deliberately preserved:
    // prompts like "Compare Go vs go" or case-sensitive code snippets must
    // not collide with their lowercase twins.
    prompt: normalizePromptForCache(args.input.prompt),
    webSearch: args.input.webSearch,
    webSearchCountryCode: args.input.webSearchCountryCode ?? null,
    // Bumped when prompt/payload shape changes — busts stale cache entries.
    systemPromptV: 6,
  });

  const cached = promptExplorerModelResultSchema.safeParse(
    await getCached(cacheKey),
  );
  if (cached.success && cached.data.status === "success") {
    // highlightBrand is not part of the cache key — re-apply it so the same
    // cached response can power different brand highlights for free.
    return reapplyHighlightBrand(cached.data, args.highlightBrand);
  }

  const answer = await args.provider.aiSearch.answer(source, {
    engine: args.model,
    prompt: args.input.prompt,
    webSearch: args.input.webSearch,
    countryCode: args.input.webSearchCountryCode,
  });
  const shaped = shapeSuccess(args.model, source, answer);

  waitUntil(
    setCached(cacheKey, shaped, PROMPT_RESPONSE_TTL_SECONDS).catch((err) => {
      console.error("ai-search.prompt-response.cache-write failed:", err);
    }),
  );

  return reapplyHighlightBrand(shaped, args.highlightBrand);
}

/**
 * Shape an answer into the brand-agnostic success payload we cache.
 * Brand-specific fields (`matchedBrand`, `brandMentioned`) are computed
 * separately by `reapplyHighlightBrand` on every read so one cache entry can
 * serve requests with different `highlightBrand` values.
 */
function shapeSuccess(
  model: PromptExplorerModel,
  source: AiAnswerSource,
  answer: AiAnswer,
): PromptExplorerModelResult {
  return {
    status: "success" as const,
    model,
    source,
    shown: answer.shown,
    modelName: answer.modelName,
    text: answer.text,
    citations: answer.citations.map((citation) => ({
      ...citation,
      matchedBrand: false,
    })),
    fanOutQueries: answer.fanOutQueries.slice(0, 20),
    brandMentioned: null,
    outputTokens:
      answer.outputTokens != null ? Math.round(answer.outputTokens) : null,
    webSearch: answer.webSearch,
  };
}

function reapplyHighlightBrand(
  result: PromptExplorerModelResult,
  highlightBrand: string | null,
): PromptExplorerModelResult {
  if (result.status !== "success") return result;
  const citations = result.citations.map((citation) => ({
    ...citation,
    matchedBrand: matchesBrand(citation.url, citation.title, highlightBrand),
  }));
  return {
    ...result,
    citations,
    brandMentioned: result.shown
      ? computeBrandMentioned(result.text, citations, highlightBrand)
      : null,
  };
}

function computeBrandMentioned(
  text: string,
  citations: { matchedBrand: boolean }[],
  highlightBrand: string | null,
): boolean | null {
  if (!highlightBrand) return null;
  if (citations.some((c) => c.matchedBrand)) return true;
  return mentionRegex(highlightBrand).test(text);
}

function matchesBrand(
  url: string,
  title: string | null | undefined,
  highlightBrand: string | null,
): boolean {
  if (!highlightBrand) return false;
  const needle = highlightBrand.toLowerCase();
  const haystack = `${url} ${title ?? ""}`.toLowerCase();
  return haystack.includes(needle);
}

function mentionRegex(brand: string): RegExp {
  // Case-insensitive match on the brand string with word-boundary guards only
  // on sides that end in a word char — otherwise \b fails for brands like
  // "C++" or "AT&T" where the terminal char is non-word. When a boundary char
  // is non-word we guard with a negative lookaround against that same char so
  // "C++" doesn't match "C+++".
  const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const firstEscaped = brand[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const lastEscaped = brand[brand.length - 1].replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&",
  );
  const leading = /^\w/.test(brand) ? "\\b" : `(?<!${firstEscaped})`;
  const trailing = /\w$/.test(brand) ? "\\b" : `(?!${lastEscaped})`;
  return new RegExp(`${leading}${escaped}${trailing}`, "i");
}

function normalizePromptForCache(prompt: string): string {
  return prompt.trim().replace(/\s+/g, " ");
}

const ACCOUNT_FAILURES: Partial<Record<ErrorCode, true>> = {
  INSUFFICIENT_CREDITS: true,
  AI_SEARCH_NOT_ENABLED: true,
  AI_SEARCH_BILLING_ISSUE: true,
  AI_SOURCE_MISSING: true,
  DATA_SOURCE_REJECTED: true,
};

/** Failures of the account behind a source, not of one model. */
function isAccountFailure(reason: unknown): reason is AppError {
  return reason instanceof AppError && ACCOUNT_FAILURES[reason.code] === true;
}

function mapErrorToResult(
  model: PromptExplorerModel,
  reason: unknown,
): PromptExplorerModelResult {
  // Log full upstream detail server-side; the client only gets a code. Upstream
  // error bodies sometimes echo request paths or diagnostic fields we don't
  // want to leak to the browser.
  console.error(`ai-search.prompt-response.${model}.error:`, reason);

  const errorCode = !isAccountFailure(reason)
    ? "UPSTREAM_ERROR"
    : reason.code === "AI_SOURCE_MISSING"
      ? "SOURCE_MISSING"
      : "SOURCE_REJECTED";
  return { status: "error" as const, model, errorCode };
}
