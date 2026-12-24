import {
  PROMPT_EXPLORER_MODELS,
  type PromptExplorerModel,
} from "@/types/schemas/ai-search";

/**
 * The services that can answer a prompt. Cloro reads what a signed-out visitor
 * sees in the app; OpenRouter and DataForSEO call the model's API, whose answer
 * can differ from the app's.
 */
export type AiAnswerSource = "cloro" | "openrouter" | "dataforseo";

/** The source each engine is asked through. An absent engine has none. */
export type AiEngineSources = Partial<
  Record<PromptExplorerModel, AiAnswerSource>
>;

/** Sources that can ask each engine, best first. */
const SOURCES_BY_ENGINE: Record<PromptExplorerModel, AiAnswerSource[]> = {
  chat_gpt: ["cloro", "openrouter", "dataforseo"],
  claude: ["openrouter", "dataforseo"],
  gemini: ["cloro", "openrouter", "dataforseo"],
  perplexity: ["openrouter", "dataforseo"],
  google_ai_overview: ["cloro"],
  google_ai_mode: ["cloro"],
};

export function assignAiEngineSources(
  available: ReadonlySet<AiAnswerSource>,
): AiEngineSources {
  const sources: AiEngineSources = {};
  for (const engine of PROMPT_EXPLORER_MODELS) {
    const source = SOURCES_BY_ENGINE[engine].find((s) => available.has(s));
    if (source) sources[engine] = source;
  }
  return sources;
}

/** Credits Cloro charges per answer (cloro.com/docs/guides/providers). */
const CLORO_CREDITS: Partial<Record<PromptExplorerModel, number>> = {
  chat_gpt: 5,
  gemini: 4,
  google_ai_overview: 5,
  google_ai_mode: 4,
};

/** What an OpenRouter answer usually costs in USD, web search included. */
export const OPENROUTER_ANSWER_USD = { low: 0.01, high: 0.03 };

type AiSourceUsage = {
  source: AiAnswerSource;
  answers: number;
  /** Cloro credits; 0 for the other sources. */
  credits: number;
};

/** What asking every engine `prompts` prompts takes from each source. */
export function estimateAiSourceUsage(
  engines: PromptExplorerModel[],
  sources: AiEngineSources,
  prompts: number,
): AiSourceUsage[] {
  const usage = new Map<AiAnswerSource, AiSourceUsage>();
  for (const engine of engines) {
    const source = sources[engine];
    if (!source) continue;
    const row = usage.get(source) ?? { source, answers: 0, credits: 0 };
    row.answers += prompts;
    if (source === "cloro")
      row.credits += prompts * (CLORO_CREDITS[engine] ?? 0);
    usage.set(source, row);
  }
  return [...usage.values()];
}
