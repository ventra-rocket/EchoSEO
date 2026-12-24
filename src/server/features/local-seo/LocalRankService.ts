import type { BillingCustomerContext } from "@/server/billing/subscription";
import { AppError } from "@/server/lib/errors";
import { resolveMapsSource } from "@/server/lib/seo-data/maps-source";
import { computeNextCheckAt } from "@/shared/rank-tracking";
import {
  buildLocalGrid,
  estimateLocalRunUsd,
  isLocalGridOnMap,
  isLocalRunActive,
  LOCAL_RUN_STALE_AFTER_MS,
  localSearchesPerRun,
  MAX_LOCAL_SEARCHES_PER_RUN,
  MAX_LOCAL_TRACKERS_PER_PROJECT,
  maxLocalKeywordsForGrid,
  type LocalRankSource,
  type LocalScheduleInterval,
} from "@/shared/local-seo";
import type {
  CreateLocalTrackerInput,
  LocalRankRun,
  UpdateLocalTrackerInput,
} from "@/types/schemas/local-seo";
import type { LocalRankWorkflowParams } from "@/server/workflows/LocalRankWorkflow";
import { LocalRankRepository as repo } from "./LocalRankRepository";
import { finalizeLocalRun } from "./localRankCollection";
import { buildLocalRunGrid } from "./localRunGrid";

/** What starting a run needs of the Workflows binding; the result is ignored. */
export type LocalWorkflowStarter = {
  create: (input: {
    id: string;
    params: LocalRankWorkflowParams;
  }) => Promise<unknown>;
};

const RUN_HISTORY_LIMIT = 20;

function nextCheckFor(interval: LocalScheduleInterval) {
  return interval === "manual" ? null : computeNextCheckAt(interval);
}

async function requireTracker(projectId: string, trackerId: string) {
  const tracker = await repo.getTracker(projectId, trackerId);
  if (!tracker) {
    throw new AppError("NOT_FOUND", "Local rank tracker not found");
  }
  return tracker;
}

function validateArea(input: {
  latitude: number;
  longitude: number;
  gridSize: number;
  spacingKm: number;
  keywords: string[];
}) {
  if (!isLocalGridOnMap(input, input.gridSize, input.spacingKm)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "This grid reaches past the edge of the map. Choose a smaller grid or spacing.",
    );
  }
  const maxKeywords = maxLocalKeywordsForGrid(input.gridSize);
  if (input.keywords.length > maxKeywords) {
    throw new AppError(
      "VALIDATION_ERROR",
      `A ${input.gridSize}×${input.gridSize} grid can track up to ${maxKeywords} keywords per run.`,
    );
  }
}

/**
 * Closes a run whose workflow is gone: one still active long past any real run
 * time. Points it saved stay; the rest fail as stopped.
 */
async function reconcileRun<T extends LocalRankRun>(run: T): Promise<T> {
  if (!isLocalRunActive(run.status)) return run;
  if (
    Date.now() - new Date(run.createdAt).getTime() <
    LOCAL_RUN_STALE_AFTER_MS
  ) {
    return run;
  }
  await finalizeLocalRun(run.id, "run_stopped");
  const closed = await repo.getRun(run.projectId, run.id);
  return closed ? { ...run, ...closed } : run;
}

async function activeRun(projectId: string, trackerId: string) {
  const run = await repo.getActiveRun(projectId, trackerId);
  if (!run) return null;
  const reconciled = await reconcileRun(run);
  return isLocalRunActive(reconciled.status) ? reconciled : null;
}

async function createTracker(input: CreateLocalTrackerInput) {
  validateArea(input);
  if (
    (await repo.countTrackers(input.projectId)) >=
    MAX_LOCAL_TRACKERS_PER_PROJECT
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      `A project can hold up to ${MAX_LOCAL_TRACKERS_PER_PROJECT} local rank trackers.`,
    );
  }
  const { keywords, ...fields } = input;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await repo.createTracker(
    {
      ...fields,
      id,
      nextCheckAt: nextCheckFor(input.scheduleInterval),
      createdAt: now,
      updatedAt: now,
    },
    keywords,
  );
  return { trackerId: id };
}

/**
 * New runs use the new settings; earlier runs keep the area they searched.
 * Refused while a run is going: it reads the tracker as it goes.
 */
async function updateTracker(input: UpdateLocalTrackerInput) {
  const { projectId, trackerId, keywords, ...fields } = input;
  const tracker = await requireTracker(projectId, trackerId);
  validateArea(input);
  if (await activeRun(projectId, trackerId)) {
    throw new AppError(
      "CONFLICT",
      "Wait for the current run to finish before changing this tracker.",
    );
  }
  const scheduleChanged = tracker.scheduleInterval !== fields.scheduleInterval;
  await repo.updateTracker(
    projectId,
    trackerId,
    {
      ...fields,
      ...(scheduleChanged && {
        nextCheckAt: nextCheckFor(fields.scheduleInterval),
        lastSkipReason: null,
      }),
    },
    keywords,
  );
}

async function deleteTracker(projectId: string, trackerId: string) {
  await requireTracker(projectId, trackerId);
  // A running check keeps buying searches from a plan it already loaded, so
  // the tracker stays until it ends.
  if (await activeRun(projectId, trackerId)) {
    throw new AppError(
      "CONFLICT",
      "Wait for the current run to finish before deleting this tracker.",
    );
  }
  await repo.deleteTracker(projectId, trackerId);
}

async function getTrackerDetail(projectId: string, trackerId: string) {
  const tracker = await requireTracker(projectId, trackerId);
  const [keywords, runs] = await Promise.all([
    repo.getKeywords(trackerId),
    repo.listRuns(projectId, trackerId, RUN_HISTORY_LIMIT),
  ]);
  const reconciled = await Promise.all(runs.map(reconcileRun));
  return {
    tracker,
    keywords,
    runs: reconciled.map((run) => ({
      ...run,
      averageRank: run.found
        ? Math.round((run.rankTotal / run.found) * 10) / 10
        : null,
      top3Percent: run.completed
        ? Math.round((run.top3 / run.completed) * 100)
        : null,
    })),
    estimate: estimateLocalRunUsd(tracker.gridSize, keywords.length),
    maxSearches: MAX_LOCAL_SEARCHES_PER_RUN,
  };
}

/**
 * Starts a run for every keyword at every point. The caller states how many
 * searches it showed the owner and from which service; any difference refuses
 * the run so nothing is bought that was not seen.
 */
async function startRun(input: {
  projectId: string;
  trackerId: string;
  expectedSearches: number;
  expectedSource: LocalRankSource;
  trigger: "manual" | "scheduled";
  billingCustomer: BillingCustomerContext;
  workflow: LocalWorkflowStarter;
}) {
  const tracker = await requireTracker(input.projectId, input.trackerId);
  const keywords = await repo.getKeywords(tracker.id);
  if (keywords.length === 0) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Add keywords before running a check.",
    );
  }
  const searches = localSearchesPerRun(tracker.gridSize, keywords.length);
  if (searches !== input.expectedSearches) {
    throw new AppError(
      "VALIDATION_ERROR",
      "This tracker changed since the estimate was shown. Review the new estimate and run again.",
    );
  }
  if (searches > MAX_LOCAL_SEARCHES_PER_RUN) {
    throw new AppError(
      "VALIDATION_ERROR",
      `One run can make at most ${MAX_LOCAL_SEARCHES_PER_RUN} searches.`,
    );
  }
  const source = await resolveMapsSource(input.billingCustomer.organizationId);
  if (!source) {
    throw new AppError(
      "DATAFORSEO_KEY_MISSING",
      "No service that can search Google Maps is connected.",
    );
  }
  if (source !== input.expectedSource) {
    throw new AppError(
      "VALIDATION_ERROR",
      "The data source changed since the estimate was shown. Review the new estimate and run again.",
    );
  }
  // Closes a stale run first so it cannot block this one forever.
  await activeRun(input.projectId, tracker.id);

  const grid = buildLocalGrid(tracker, tracker.gridSize, tracker.spacingKm);
  const runId = crypto.randomUUID();
  const inserted = await repo.insertRun(
    {
      id: runId,
      trackerId: tracker.id,
      projectId: input.projectId,
      trigger: input.trigger,
      status: "queued",
      gridSize: tracker.gridSize,
      spacingKm: tracker.spacingKm,
      latitude: tracker.latitude,
      longitude: tracker.longitude,
      cid: tracker.cid,
      businessName: tracker.businessName,
      domain: tracker.domain,
      pointsTotal: searches,
      source,
      createdAt: new Date().toISOString(),
    },
    keywords.flatMap(({ keyword }) =>
      grid.map((point) => ({
        id: crypto.randomUUID(),
        keyword,
        ...point,
        status: "pending" as const,
      })),
    ),
  );
  if (!inserted)
    return { ok: false as const, reason: "already_running" as const };

  try {
    await input.workflow.create({
      id: runId,
      params: {
        runId,
        projectId: input.projectId,
        billingCustomer: input.billingCustomer,
      },
    });
  } catch (error) {
    // Nothing was searched; close the run so the tracker is usable again.
    console.error("[local-seo] workflow start failed:", error);
    await finalizeLocalRun(runId, "run_stopped");
    throw new AppError("UPSTREAM_UNAVAILABLE", "The run could not be started.");
  }
  return { ok: true as const, runId };
}

async function getRunGrid(projectId: string, trackerId: string, runId: string) {
  const run = await repo.getRun(projectId, runId);
  if (!run || run.trackerId !== trackerId) {
    throw new AppError("NOT_FOUND", "Local rank run not found");
  }
  const current = await reconcileRun(run);
  return buildLocalRunGrid(current, await repo.getRunPoints(runId));
}

/** The newest run that saved any point, for the default view and MCP. */
async function getLatestRunId(projectId: string, trackerId: string) {
  const runs = await repo.listRuns(projectId, trackerId, RUN_HISTORY_LIMIT);
  return runs.find((run) => run.completed > 0)?.id ?? runs[0]?.id ?? null;
}

export const LocalRankService = {
  listTrackers: repo.listTrackers,
  createTracker,
  updateTracker,
  deleteTracker,
  getTrackerDetail,
  startRun,
  getRunGrid,
  getLatestRunId,
} as const;
