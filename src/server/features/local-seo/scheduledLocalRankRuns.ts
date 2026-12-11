import { orgMayUsePaidFeatures } from "@/server/billing/subscription";
import { resolveDataforseoCredentialAccess } from "@/server/lib/dataforseo/credential-access-policy";
import { resolveDataforseoCredentials } from "@/server/lib/dataforseo/resolve-credentials";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import { computeNextCheckAt } from "@/shared/rank-tracking";
import { localSearchesPerRun } from "@/shared/local-seo";
import { LocalRankRepository as repo } from "./LocalRankRepository";
import { claimDueTracker, getDueTrackers } from "./localRankScheduleQueries";
import {
  LocalRankService,
  type LocalWorkflowStarter,
} from "./LocalRankService";

/** Trackers examined per tick. */
const DUE_TRACKERS_PER_TICK = 25;
/** Paid searches admitted per tick across all trackers; the first is exempt. */
const SEARCH_BUDGET_PER_TICK = 750;

type SkipReason = "plan_required" | "key_missing" | "no_keywords";

/**
 * Cron body: start a run for each tracker whose owner turned a weekly or
 * monthly schedule on and whose time has come. Each slot is claimed with a
 * compare-and-set before anything is bought, so a tracker runs at most once
 * per slot; a run that cannot start gives the slot back.
 */
export async function runScheduledLocalRankRuns(env: {
  LOCAL_RANK_WORKFLOW: LocalWorkflowStarter;
}) {
  const due = await getDueTrackers(
    new Date().toISOString(),
    DUE_TRACKERS_PER_TICK,
  );
  if (due.length === 0) return;
  const isHosted = await isHostedServerAuthMode();
  let searchesStarted = 0;
  let started = 0;

  for (const { tracker, organizationId } of due) {
    const interval = tracker.scheduleInterval;
    const observed = tracker.nextCheckAt;
    if (interval === "manual" || !observed) continue;
    const nextCheckAt = computeNextCheckAt(interval, observed);
    const claim = (lastSkipReason: SkipReason | null) =>
      claimDueTracker({
        trackerId: tracker.id,
        observedNextCheckAt: observed,
        nextCheckAt,
        lastSkipReason,
      });

    try {
      const keywords = await repo.getKeywords(tracker.id);
      if (keywords.length === 0) {
        await claim("no_keywords");
        continue;
      }
      const searches = localSearchesPerRun(tracker.gridSize, keywords.length);
      if (started > 0 && searchesStarted + searches > SEARCH_BUDGET_PER_TICK) {
        break;
      }
      if (isHosted && !(await orgMayUsePaidFeatures(organizationId))) {
        await claim("plan_required");
        continue;
      }
      const access = await resolveDataforseoCredentialAccess(
        await resolveDataforseoCredentials(organizationId),
      );
      if (access === "unavailable") {
        await claim("key_missing");
        continue;
      }
      if (!(await claim(null))) continue;

      const result = await LocalRankService.startRun({
        projectId: tracker.projectId,
        trackerId: tracker.id,
        expectedSearches: searches,
        trigger: "scheduled",
        billingCustomer: {
          userId: "system",
          userEmail: "system@echoseo.ventrarocket.vn",
          organizationId,
          projectId: tracker.projectId,
        },
        workflow: env.LOCAL_RANK_WORKFLOW,
      });
      if (result.ok) {
        started++;
        searchesStarted += searches;
        continue;
      }
      // Another run is going: hand the slot back for the next tick.
      await claimDueTracker({
        trackerId: tracker.id,
        observedNextCheckAt: nextCheckAt,
        nextCheckAt: observed,
        lastSkipReason: null,
      });
    } catch (error) {
      // The slot stays claimed when the start failed: a broken tracker must
      // not be retried (and charged) on every tick.
      console.error(`[cron] local rank tracker ${tracker.id} failed:`, error);
    }
  }
  console.log({
    event: "local-rank-scheduled-tick",
    due: due.length,
    started,
    searchesStarted,
  });
}
