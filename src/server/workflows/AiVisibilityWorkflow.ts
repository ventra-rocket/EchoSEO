import {
  WorkflowEntrypoint,
  type WorkflowEvent,
  type WorkflowStep,
} from "cloudflare:workers";
import {
  collectAiVisibilityBatch,
  prepareAiVisibilityRun,
  type AiVisibilityTask,
  type AiVisibilityWorkflowParams,
} from "@/server/features/ai-visibility/aiVisibilityRuns";
import { AiVisibilityRunRepository } from "@/server/features/ai-visibility/repositories/aiVisibilityRunRepository";

// Each answer is a paid live call, so a collect step runs exactly once: a
// retry could ask (and bill) the same answers twice. Up to 4 answers, each up
// to ~2 minutes, at 2 per engine in flight.
const PAID_STEP = {
  retries: { limit: 0, delay: "1 second" as const },
  timeout: "10 minutes" as const,
};
// Steps that only read and write our own rows are free and safe to repeat.
const FREE_STEP = {
  retries: { limit: 2, delay: "10 seconds" as const },
  timeout: "2 minutes" as const,
};

/**
 * One prompt-tracking run: prepare → one paid step per batch of answers →
 * finalize. A batch whose step fails (engine error or timeout) leaves its
 * unsaved answers pending; the other batches still run, and finalize fails
 * the leftovers, so a broken engine yields a partial run instead of nothing.
 */
export class AiVisibilityWorkflow extends WorkflowEntrypoint<
  Env,
  AiVisibilityWorkflowParams
> {
  async run(
    event: WorkflowEvent<AiVisibilityWorkflowParams>,
    step: WorkflowStep,
  ) {
    const { runId, customer } = event.payload;
    let batches: AiVisibilityTask[][];
    try {
      batches = await step.do("prepare", FREE_STEP, () =>
        prepareAiVisibilityRun(runId),
      );
    } catch (error) {
      await step.do("fail", FREE_STEP, () =>
        AiVisibilityRunRepository.failRunIfActive(runId, "INTERNAL_ERROR"),
      );
      throw error;
    }

    for (const [index, tasks] of batches.entries()) {
      try {
        const { abortCode } = await step.do(`collect-${index}`, PAID_STEP, () =>
          collectAiVisibilityBatch(runId, customer, tasks),
        );
        if (abortCode) {
          // The account cannot answer anything else in this run.
          await step.do("abort", FREE_STEP, () =>
            AiVisibilityRunRepository.failPendingAnswers(runId, abortCode),
          );
          break;
        }
      } catch (error) {
        console.warn(`[ai-visibility] ${runId} collect-${index} failed`, error);
      }
    }

    await step.do("finalize", FREE_STEP, () =>
      AiVisibilityRunRepository.finalizeRun(runId),
    );
  }
}
