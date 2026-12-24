import type { BillingCustomerContext } from "@/server/billing/subscription";
import { asAppError } from "@/server/lib/errors";
import { createSeoDataProvider } from "@/server/lib/seo-data";
import { isProviderAuthFailureMessage } from "@/shared/provider-failure";
import {
  isLocalRunActive,
  localGridZoom,
  localPointCoordinate,
  type LocalPointError,
  type LocalRunStatus,
} from "@/shared/local-seo";
import { LocalRankRepository as repo } from "./LocalRankRepository";
import {
  canRuleOutTarget,
  findTargetRank,
  type LocalTarget,
} from "./localRankMatching";

type LocalPlannedPoint = {
  id: string;
  keyword: string;
  latitude: number;
  longitude: number;
};

type LocalRunPlan = {
  runId: string;
  languageCode: string;
  countryCode: string;
  zoom: number;
  target: LocalTarget;
  points: LocalPlannedPoint[];
};

/** Errors that will fail every further search on this account. */
const ACCOUNT_WIDE: Partial<Record<LocalPointError, true>> = {
  key_missing: true,
  auth_failed: true,
  insufficient_credits: true,
};

export function classifyLocalSearchError(error: unknown): LocalPointError {
  const appError = asAppError(error);
  const message = error instanceof Error ? error.message : String(error);
  if (
    appError?.code === "DATAFORSEO_KEY_MISSING" ||
    /No DataForSEO API key configured/.test(message) ||
    /Missing required environment variable: BRIGHTDATA_/.test(message)
  ) {
    return "key_missing";
  }
  if (
    appError?.code === "DATAFORSEO_AUTH_FAILED" ||
    appError?.code === "DATA_SOURCE_REJECTED"
  ) {
    return "auth_failed";
  }
  if (
    appError?.code === "INSUFFICIENT_CREDITS" ||
    appError?.code === "PAYMENT_REQUIRED"
  ) {
    return "insufficient_credits";
  }
  return isProviderAuthFailureMessage(message)
    ? "auth_failed"
    : "provider_error";
}

/**
 * Marks the run running and returns the searches still to make. Null when the
 * run is gone or already closed, so a replayed workflow buys nothing.
 */
export async function prepareLocalRun(
  projectId: string,
  runId: string,
): Promise<LocalRunPlan | null> {
  const run = await repo.getRun(projectId, runId);
  if (!run || !isLocalRunActive(run.status)) return null;
  const tracker = await repo.getTracker(projectId, run.trackerId);
  if (!tracker) return null;
  await repo.updateRun(runId, { status: "running" });
  return {
    runId,
    languageCode: tracker.languageCode,
    countryCode: tracker.countryCode,
    zoom: localGridZoom(run, run.latitude),
    target: {
      cid: run.cid,
      businessName: run.businessName,
      domain: run.domain,
    },
    points: await repo.getPendingPoints(runId),
  };
}

/**
 * One paid Maps search per point, all at once, each saved as it returns, all
 * through the source stored on the run. A failed search fails its point and is
 * never repeated, as does one whose listings cannot tell whether the business
 * is among them. Returns the error that
 * should stop the rest of the run when the account itself was refused, or
 * `run_stopped` when the run was closed (stale cleanup, tracker deleted).
 *
 * The batch is re-read first: only points still pending under a live run are
 * bought, so a step the engine re-executes after saving its results, or a run
 * closed meanwhile, never pays again.
 */
export async function searchLocalPoints(
  plan: Omit<LocalRunPlan, "points">,
  batch: LocalPlannedPoint[],
  customer: BillingCustomerContext,
): Promise<{ stop: LocalPointError | null }> {
  const searchable = await repo.getSearchablePoints(
    plan.runId,
    batch.map((point) => point.id),
  );
  if (!searchable) return { stop: "run_stopped" };
  const { source, pendingIds } = searchable;
  const points = batch.filter((point) => pendingIds.has(point.id));
  if (points.length === 0) return { stop: null };
  const provider = createSeoDataProvider(customer);
  const outcomes = await Promise.all(
    points.map(async (point): Promise<LocalPointError | null> => {
      try {
        const listings = await provider.serp.mapsListings(source, {
          keyword: point.keyword,
          coordinate: localPointCoordinate(point, plan.zoom),
          languageCode: plan.languageCode,
          countryCode: plan.countryCode,
        });
        const rank = findTargetRank(listings, plan.target);
        if (rank == null && !canRuleOutTarget(listings, plan.target)) {
          console.warn(
            `[local-seo] point ${point.id}: ${source} returned listings without a CID`,
          );
          return "cid_missing";
        }
        await repo.completePoint(point.id, {
          rank,
          resultsCount: listings.filter((listing) => !listing.sponsored).length,
          listings: JSON.stringify(listings),
        });
        return null;
      } catch (error) {
        const code = classifyLocalSearchError(error);
        console.warn(`[local-seo] point ${point.id} failed (${code}):`, error);
        return code;
      }
    }),
  );

  let stop: LocalPointError | null = null;
  const failures = new Map<LocalPointError, string[]>();
  outcomes.forEach((code, index) => {
    if (!code) return;
    if (ACCOUNT_WIDE[code]) stop = code;
    failures.set(code, [...(failures.get(code) ?? []), points[index].id]);
  });
  for (const [code, ids] of failures) {
    await repo.failPoints(plan.runId, ids, code);
  }
  return { stop };
}

export async function failLocalPoints(
  runId: string,
  points: LocalPlannedPoint[],
  error: LocalPointError,
) {
  await repo.failPoints(
    runId,
    points.map((point) => point.id),
    error,
  );
}

function localRunOutcome(counts: {
  total: number;
  completed: number;
}): LocalRunStatus {
  if (counts.total > 0 && counts.completed === counts.total) return "completed";
  return counts.completed > 0 ? "partial" : "failed";
}

/**
 * Closes the run: any point still pending is failed (it was never searched,
 * or its answer was lost), then the run is completed, partial or failed by
 * what was saved. `error` is the reason the run stopped early, if it did.
 */
export async function finalizeLocalRun(
  runId: string,
  error: LocalPointError | null = null,
) {
  // A run already closed (or deleted with its tracker) keeps its outcome.
  const status = await repo.getRunStatus(runId);
  if (!status || !isLocalRunActive(status)) return;
  await repo.failPoints(runId, "all-pending", error ?? "run_stopped");
  const counts = await repo.countPointStatuses(runId);
  const total = counts.reduce((sum, row) => sum + row.total, 0);
  const completed =
    counts.find((row) => row.status === "completed")?.total ?? 0;
  await repo.updateRun(runId, {
    status: localRunOutcome({ total, completed }),
    error,
    completedAt: new Date().toISOString(),
  });
}
