import { NonRetryableError } from "cloudflare:workflows";
import type { BillingCustomerContext } from "@/server/billing/subscription";
import { AppError, asAppError } from "@/server/lib/errors";
import { createSeoDataProvider } from "@/server/lib/seo-data";
import { resolveAiEngineSources } from "@/server/lib/seo-data/ai-source";
import type {
  AiAnswerSource,
  AiEngineSources,
} from "@/shared/ai-answer-source";
import {
  AI_VISIBILITY_ANSWERS_PER_STEP,
  AI_VISIBILITY_ENGINE_CONCURRENCY,
  AI_VISIBILITY_STALE_RUN_MS,
  type AiVisibilityEngine,
} from "@/shared/ai-visibility";
import type { ErrorCode } from "@/shared/error-codes";
import { webSearchCountryCodeSchema } from "@/types/schemas/ai-search";
import { parseAiVisibilityAnswer } from "./aiVisibilityMatching";
import { trackerBrands } from "./aiVisibilityService";
import { AiVisibilityTrackerRepository as trackers } from "./repositories/aiVisibilityTrackerRepository";
import { AiVisibilityRunRepository as runs } from "./repositories/aiVisibilityRunRepository";

export type AiVisibilityWorkflowParams = {
  runId: string;
  customer: BillingCustomerContext;
};

/** The one Workflows method starting a run needs. */
export type AiVisibilityWorkflowStarter = Pick<
  Workflow<AiVisibilityWorkflowParams>,
  "create"
>;

type AiVisibilityStartResult =
  | { ok: true; runId: string }
  | { ok: false; reason: "already_running"; blockingRunId: string | null };

export type AiVisibilityTask = {
  answerId: string;
  engine: AiVisibilityEngine;
  prompt: string;
};

/**
 * Failures that belong to the account, not the answer: every further call to
 * the same source would fail the same way, so the run stops asking that source.
 */
const ACCOUNT_LEVEL_CODES: Partial<Record<ErrorCode, true>> = {
  INSUFFICIENT_CREDITS: true,
  PAYMENT_REQUIRED: true,
  AI_SEARCH_NOT_ENABLED: true,
  AI_SEARCH_BILLING_ISSUE: true,
  DATAFORSEO_AUTH_FAILED: true,
  DATAFORSEO_KEY_MISSING: true,
  DATA_SOURCE_REJECTED: true,
};

/**
 * Creates a run with one pending answer per prompt and engine that has a
 * source, then starts its
 * workflow (workflow id = run id). One active run per tracker: a second start
 * reports the run already in flight, unless that run is older than any real
 * run can be, in which case its workflow died and the run is failed so the
 * tracker is not blocked forever.
 */
export async function startAiVisibilityRun(input: {
  projectId: string;
  trigger: "manual" | "scheduled";
  workflow: AiVisibilityWorkflowStarter;
  sources: AiEngineSources;
  customer: BillingCustomerContext;
}): Promise<AiVisibilityStartResult> {
  const tracker = await trackers.getTracker(input.projectId);
  if (!tracker) {
    throw new AppError("VALIDATION_ERROR", "Save the brand settings first");
  }
  const prompts = await trackers.listActivePrompts(input.projectId);
  if (prompts.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Add at least one prompt first");
  }
  const engines = tracker.engines.filter((engine) => input.sources[engine]);
  if (engines.length === 0) throw new AppError("AI_SOURCE_MISSING");
  const answers = prompts.flatMap((prompt) =>
    engines.map((engine) => ({ promptId: prompt.id, engine })),
  );

  for (let attempt = 0; attempt < 2; attempt++) {
    const runId = crypto.randomUUID();
    const created = await runs.tryCreateRun({
      runId,
      trackerId: tracker.id,
      projectId: input.projectId,
      trigger: input.trigger,
      answers,
    });
    if (created) {
      try {
        await input.workflow.create({
          id: runId,
          params: { runId, customer: input.customer },
        });
      } catch (error) {
        await runs.failRunIfActive(runId, "WORKFLOW_START_FAILED");
        throw error;
      }
      return { ok: true, runId };
    }

    const blocker = await runs.getActiveRun(tracker.id);
    if (!blocker) continue;
    const ageMs = Date.now() - new Date(blocker.createdAt).getTime();
    if (attempt === 0 && ageMs > AI_VISIBILITY_STALE_RUN_MS) {
      await runs.failRunIfActive(blocker.id, "STALE_RUN");
      continue;
    }
    return { ok: false, reason: "already_running", blockingRunId: blocker.id };
  }
  const blocker = await runs.getActiveRun(tracker.id);
  return {
    ok: false,
    reason: "already_running",
    blockingRunId: blocker?.id ?? null,
  };
}

// Each function below is one workflow step body: inputs are its parameters and
// the return value is what the workflow engine persists and replays.

/** Marks the run running and splits its pending answers into step batches. */
export async function prepareAiVisibilityRun(
  runId: string,
): Promise<AiVisibilityTask[][]> {
  // A retried prepare finds the run already running and carries on. A run
  // that a stale-run cleanup already closed is never resurrected.
  if (!(await runs.markRunRunning(runId))) {
    const run = await runs.getRun(runId);
    if (run?.status !== "running") {
      throw new NonRetryableError(
        `AI visibility run ${runId} is ${run?.status ?? "missing"}`,
      );
    }
  }
  const pending = await runs.listPendingAnswers(runId);
  const tasks = pending.map((row) => ({
    answerId: row.id,
    engine: row.engine,
    prompt: row.prompt,
  }));
  const batches: AiVisibilityTask[][] = [];
  for (let i = 0; i < tasks.length; i += AI_VISIBILITY_ANSWERS_PER_STEP) {
    batches.push(tasks.slice(i, i + AI_VISIBILITY_ANSWERS_PER_STEP));
  }
  return batches;
}

/**
 * Asks each task's engine once and saves the answer as soon as it arrives, so
 * a step that times out keeps every answer already paid for. Calls run with at
 * most AI_VISIBILITY_ENGINE_CONCURRENCY in flight per engine. A failed answer
 * is recorded, never retried: a lost response can hide a charge. When a source
 * refuses the account, the run's remaining answers from it fail too, and later
 * batches find nothing left to ask it.
 */
export async function collectAiVisibilityBatch(
  runId: string,
  customer: BillingCustomerContext,
  tasks: AiVisibilityTask[],
): Promise<void> {
  const run = await runs.getRun(runId);
  const tracker = run ? await trackers.getTracker(run.projectId) : null;
  if (!run || !tracker || run.status !== "running") return;
  // The engine can run a step again when its result was never recorded (an
  // instance restart mid-step). Answers an earlier execution already saved
  // or failed must not be bought twice, so only still-pending ones are asked.
  const pendingIds = await runs.listPendingAnswerIds(runId);
  const unanswered = tasks.filter((task) => pendingIds.has(task.answerId));
  if (unanswered.length === 0) return;

  const { brand, competitors } = trackerBrands(tracker);
  const brands = [brand, ...competitors];
  const sources = await resolveAiEngineSources(customer.organizationId);
  const provider = createSeoDataProvider({
    ...customer,
    projectId: run.projectId,
  });
  const countryCode = webSearchCountryCodeSchema.safeParse(
    tracker.webSearchCountryCode,
  ).data;
  const refused = new Map<AiAnswerSource, ErrorCode>();

  const askOne = async (task: AiVisibilityTask) => {
    const source = sources[task.engine];
    if (!source || refused.has(source)) {
      const code = (source && refused.get(source)) ?? "AI_SOURCE_MISSING";
      await runs.failPendingAnswers(runId, code, [task.answerId]);
      return;
    }
    // Checked again right before paying: a concurrent execution of the same
    // step may have saved this answer meanwhile.
    if (!(await runs.isAnswerPending(task.answerId))) return;
    try {
      const answer = await provider.aiSearch.answer(source, {
        engine: task.engine,
        prompt: task.prompt,
        webSearch: true,
        countryCode,
      });
      await runs.saveAnswer({
        answerId: task.answerId,
        source,
        status: answer.shown ? "completed" : "not_shown",
        ...parseAiVisibilityAnswer(answer, answer.shown ? brands : []),
      });
    } catch (error) {
      const code = asAppError(error)?.code ?? "INTERNAL_ERROR";
      console.warn(
        `[ai-visibility] ${runId} answer ${task.answerId} (${task.engine}, ${source}) failed:`,
        error,
      );
      if (ACCOUNT_LEVEL_CODES[code]) refused.set(source, code);
      await runs.failPendingAnswers(runId, code, [task.answerId]);
    }
  };

  const byEngine = new Map<AiVisibilityEngine, AiVisibilityTask[]>();
  for (const task of unanswered) {
    const list = byEngine.get(task.engine) ?? [];
    list.push(task);
    byEngine.set(task.engine, list);
  }
  await Promise.all(
    [...byEngine.values()].map((queue) =>
      runPool(queue, AI_VISIBILITY_ENGINE_CONCURRENCY, askOne),
    ),
  );
  for (const [source, code] of refused) {
    await runs.failPendingEngines(
      runId,
      code,
      tracker.engines.filter((engine) => sources[engine] === source),
    );
  }
}

/** Runs `work` over `items` with at most `limit` in flight. */
async function runPool<T>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<void>,
) {
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const item = items[next++];
        await work(item);
      }
    },
  );
  await Promise.all(workers);
}
