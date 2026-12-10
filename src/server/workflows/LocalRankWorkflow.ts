import {
  WorkflowEntrypoint,
  type WorkflowEvent,
  type WorkflowStep,
} from "cloudflare:workers";
import type { BillingCustomerContext } from "@/server/billing/subscription";
import {
  failLocalPoints,
  finalizeLocalRun,
  prepareLocalRun,
  searchLocalPoints,
} from "@/server/features/local-seo/localRankCollection";
import {
  LOCAL_SEARCH_CONCURRENCY,
  type LocalPointError,
} from "@/shared/local-seo";

export type LocalRankWorkflowParams = {
  runId: string;
  projectId: string;
  billingCustomer: BillingCustomerContext;
};

// Bookkeeping steps may retry: they only read and write our own rows.
const BOOKKEEPING = {
  retries: {
    limit: 3,
    delay: "2 seconds" as const,
    backoff: "exponential" as const,
  },
  timeout: "1 minute" as const,
};
// Paid steps run once. A retry would buy the same searches again; a failed
// step fails its points instead.
const PAID_ONCE = {
  retries: { limit: 0, delay: "1 second" as const },
  timeout: "3 minutes" as const,
};

/**
 * One local rank run: every keyword searched on Google Maps from every grid
 * point. Searches go out a few at a time, each batch in its own step so a
 * finished batch is never repeated when the engine replays the workflow.
 */
export class LocalRankWorkflow extends WorkflowEntrypoint<
  Env,
  LocalRankWorkflowParams
> {
  async run(event: WorkflowEvent<LocalRankWorkflowParams>, step: WorkflowStep) {
    const { runId, projectId, billingCustomer } = event.payload;
    try {
      const plan = await step.do("prepare", BOOKKEEPING, () =>
        prepareLocalRun(projectId, runId),
      );
      if (!plan) return;
      const { points, ...search } = plan;

      let stop: LocalPointError | null = null;
      for (
        let offset = 0;
        offset < points.length && !stop;
        offset += LOCAL_SEARCH_CONCURRENCY
      ) {
        const batch = points.slice(offset, offset + LOCAL_SEARCH_CONCURRENCY);
        try {
          const outcome = await step.do(`search-${offset}`, PAID_ONCE, () =>
            searchLocalPoints(search, batch, billingCustomer),
          );
          stop = outcome.stop;
        } catch (error) {
          console.error(
            `[local-seo] run ${runId} batch ${offset} failed:`,
            error,
          );
          await step.do(`fail-${offset}`, BOOKKEEPING, () =>
            failLocalPoints(runId, batch, "provider_error"),
          );
        }
      }

      await step.do("finalize", BOOKKEEPING, () =>
        finalizeLocalRun(runId, stop),
      );
    } catch (error) {
      console.error(`[local-seo] run ${runId} failed:`, error);
      await step.do("finalize-after-error", BOOKKEEPING, () =>
        finalizeLocalRun(runId, "run_stopped"),
      );
    }
  }
}
