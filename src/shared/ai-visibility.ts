import { computeNextCheckAt } from "@/shared/rank-tracking";
import {
  PROMPT_EXPLORER_MODELS,
  type PromptExplorerModel,
} from "@/types/schemas/ai-search";

/**
 * Engines prompt tracking can ask: the DataForSEO LLM Responses models that
 * Prompt Explorer already uses, so tracking needs no integration of its own.
 */
export const AI_VISIBILITY_ENGINES = PROMPT_EXPLORER_MODELS;
export type AiVisibilityEngine = PromptExplorerModel;

/** Tracked prompts per project. Bounds every run to prompts × engines answers. */
export const AI_VISIBILITY_MAX_PROMPTS = 25;
export const AI_VISIBILITY_MAX_COMPETITORS = 10;
export const AI_VISIBILITY_MAX_ALIASES = 5;
export const AI_VISIBILITY_MAX_PROMPT_LENGTH = 500;
export const AI_VISIBILITY_MAX_TOPIC_LENGTH = 60;

/**
 * Answers collected in one workflow step. Each answer is one paid live call
 * plus up to five D1 writes, so a step stays well inside the Workers Free
 * plan's 50 subrequests per invocation.
 */
export const AI_VISIBILITY_ANSWERS_PER_STEP = 4;
/** Concurrent calls to one engine inside a step. */
export const AI_VISIBILITY_ENGINE_CONCURRENCY = 2;

/** Runs shown in the trend and used for per-prompt mention rates. */
export const AI_VISIBILITY_TREND_RUNS = 12;

/**
 * A queued or running run older than this is treated as dead (its workflow
 * instance died without finalizing) and failed when a new run starts, so a
 * lost instance can never block the tracker forever. A full run is at most
 * 25 prompts × 4 engines in 25 steps of a few minutes each, far below this.
 */
export const AI_VISIBILITY_STALE_RUN_MS = 6 * 60 * 60 * 1000;

/** Paid answers one run of this tracker asks for. */
export function aiVisibilityAnswersPerRun(
  promptCount: number,
  engineCount: number,
): number {
  return promptCount * engineCount;
}

/** Weekly slot after `previous`, or a fresh slot about a week out. */
export function computeNextAiVisibilityCheckAt(
  previous?: string | null,
): string {
  return computeNextCheckAt("weekly", previous);
}

export type AiVisibilitySkipReason =
  | "no_prompts"
  | "plan_required"
  | "key_missing";
