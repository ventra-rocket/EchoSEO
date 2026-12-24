import { orgMayUsePaidFeatures } from "@/server/billing/subscription";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import { resolveAiEngineSources } from "@/server/lib/seo-data/ai-source";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import {
  computeNextAiVisibilityCheckAt,
  type AiVisibilitySkipReason,
} from "@/shared/ai-visibility";
import {
  startAiVisibilityRun,
  type AiVisibilityWorkflowStarter,
} from "./aiVisibilityRuns";
import { AiVisibilityTrackerRepository as trackers } from "./repositories/aiVisibilityTrackerRepository";

/**
 * Runs started per tick. Each run is at most 25 prompts × 6 engines of paid
 * live calls, so a handful per 15-minute tick keeps the sources' accounts well
 * inside their rate limits; the rest stay due and start next tick.
 */
const STARTS_PER_TICK = 5;
const TICK_DEADLINE_MS = 2 * 60 * 1000;

/**
 * Cron body: start the weekly run of every tracker whose user turned the
 * schedule on and whose slot is due. Every advance of `nextCheckAt` is a
 * compare-and-set on the observed slot, so a tracker is claimed by one tick
 * only, and the slot is claimed before the run starts: a run that fails never
 * makes the tracker due again (no retry storm on a paid call). A tracker that
 * cannot run (no prompts, no plan, no source) moves to its next slot with the
 * reason recorded for the UI.
 */
export async function runScheduledAiVisibility(env: {
  AI_VISIBILITY_WORKFLOW: AiVisibilityWorkflowStarter;
}) {
  const due = await trackers.getDueTrackers(new Date().toISOString());
  if (due.length === 0) return;
  const isHosted = await isHostedServerAuthMode();
  const deadline = Date.now() + TICK_DEADLINE_MS;
  // Per tick only: module scope would cache a denial across invocations.
  const orgSources = new Map<string, Promise<AiEngineSources | null>>();
  /** The organization's engine sources, or null without a paid plan. */
  const sourcesOf = (organizationId: string) => {
    let sources = orgSources.get(organizationId);
    if (!sources) {
      sources = (async () =>
        isHosted && !(await orgMayUsePaidFeatures(organizationId))
          ? null
          : resolveAiEngineSources(organizationId))();
      orgSources.set(organizationId, sources);
    }
    return sources;
  };

  const summary = { candidates: due.length, started: 0, skipped: 0, errors: 0 };
  for (const tracker of due) {
    if (summary.started >= STARTS_PER_TICK || Date.now() >= deadline) break;
    if (!tracker.nextCheckAt) continue;
    try {
      const observedNextCheckAt = tracker.nextCheckAt;
      const nextCheckAt = computeNextAiVisibilityCheckAt(observedNextCheckAt);
      const sources = await sourcesOf(tracker.organizationId);
      let skipReason: AiVisibilitySkipReason | null = null;
      if ((await trackers.listActivePrompts(tracker.projectId)).length === 0) {
        skipReason = "no_prompts";
      } else if (!sources) {
        skipReason = "plan_required";
      } else if (!tracker.engines.some((engine) => sources[engine])) {
        skipReason = "key_missing";
      }
      const claimed = await trackers.claimDueTracker({
        trackerId: tracker.id,
        observedNextCheckAt,
        nextCheckAt,
        lastSkipReason: skipReason,
      });
      if (!claimed) continue;
      if (skipReason || !sources) {
        summary.skipped++;
        continue;
      }
      const result = await startAiVisibilityRun({
        projectId: tracker.projectId,
        trigger: "scheduled",
        workflow: env.AI_VISIBILITY_WORKFLOW,
        sources,
        customer: {
          userId: "system",
          userEmail: "system@echoseo.ventrarocket.vn",
          organizationId: tracker.organizationId,
          projectId: tracker.projectId,
        },
      });
      // A manual run already in flight covers this week's check.
      if (result.ok) summary.started++;
      else summary.skipped++;
    } catch (error) {
      // Gate errors leave the slot untouched (it stays due); a start error
      // after the claim leaves it advanced, so an outage cannot herd retries.
      summary.errors++;
      console.error(
        `[cron] AI visibility tracker ${tracker.id} failed to start`,
        error,
      );
    }
  }
  (summary.errors > 0 ? console.error : console.log)({
    event: "ai_visibility_scheduler_summary",
    ...summary,
  });
}
