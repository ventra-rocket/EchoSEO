import type { WorkflowSleepDuration } from "cloudflare:workers";
import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import { firstRejectionMessage } from "@/server/features/rank-tracking/services/rankCheckRunStatus";
import { MAX_TASKS_PER_POST } from "@/server/lib/dataforseo";
import type {
  PostedRankCheckTask,
  RankCheckTaskInput,
} from "@/server/lib/dataforseo";
import type { SeoDataProvider } from "@/server/lib/seo-data";
import {
  saveResults,
  selectRecheckPairs,
  type RankCheckResultWithDevice,
  type SaveMode,
} from "@/server/workflows/rankCheckResults";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { KEYWORDS_PER_BATCH } from "@/shared/rank-tracking";

const SINGLE_ATTEMPT_STEP_CONFIG = {
  retries: { limit: 0, delay: "1 second" as const },
  timeout: "2 minutes" as const,
};

type KeywordEntry = { id: string; keyword: string };

/** The slice of `WorkflowStep` a check uses, so tests can pass a plain fake. */
interface RankCheckStep {
  do<T>(
    name: string,
    config: typeof SINGLE_ATTEMPT_STEP_CONFIG | typeof COLLECT_STEP_CONFIG,
    callback: () => Promise<T>,
  ): Promise<T>;
  sleep(name: string, duration: WorkflowSleepDuration): Promise<void>;
}

interface CheckContext {
  client: {
    serp: Pick<
      SeoDataProvider["serp"],
      "rankCheck" | "rankCheckTaskPost" | "rankCheckTaskGet"
    >;
  };
  keywords: KeywordEntry[];
  devices: RankTrackingConfig["devices"];
  serpDepth: number;
  domain: string;
  locationCode: number;
  languageCode: string;
  runId: string;
  configId: string;
}

/** The devices a config checks, in a fixed order. */
export function deviceList(
  devices: RankTrackingConfig["devices"],
): Array<"desktop" | "mobile"> {
  return devices === "both" ? ["desktop", "mobile"] : [devices];
}

/** Expand keywords into one task input per keyword/device pair. */
function expandToTaskInputs(
  keywords: KeywordEntry[],
  devices: RankTrackingConfig["devices"],
): RankCheckTaskInput[] {
  return keywords.flatMap((kw) =>
    deviceList(devices).map((device) => ({
      keyword: kw.keyword,
      keywordId: kw.id,
      device,
    })),
  );
}

// ---------------------------------------------------------------------------
// Step bodies. Each runs inside a single step.do: inputs are its parameters,
// the return value is what the workflow engine persists and replays. They must
// not touch any mutable state outside their arguments.
// ---------------------------------------------------------------------------

interface LiveBatchOutcome {
  /** Snapshots written for this batch. */
  written: number;
  /** First per-call failure, or null when every call succeeded. */
  failureReason: string | null;
}

/**
 * Check keyword/device pairs against the live endpoint and persist snapshots.
 * Per-call failures are logged and skipped (the metered client already charged
 * or refused each call individually), but the first reason is handed back so
 * finalization can say why rather than only how many.
 */
async function checkBatchLive(
  ctx: CheckContext,
  tasks: RankCheckTaskInput[],
  mode: SaveMode = "firstRead",
): Promise<LiveBatchOutcome> {
  const settled = await Promise.allSettled(
    tasks.map((task) =>
      ctx.client.serp
        .rankCheck({
          keyword: task.keyword,
          keywordId: task.keywordId,
          locationCode: ctx.locationCode,
          languageCode: ctx.languageCode,
          device: task.device,
          targetDomain: ctx.domain,
          depth: ctx.serpDepth,
        })
        .then((r) => ({ ...r, device: task.device })),
    ),
  );
  const results: RankCheckResultWithDevice[] = [];
  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      results.push(outcome.value);
    } else {
      console.error(
        `[rank-check] ${ctx.runId} live call failed:`,
        outcome.reason,
      );
    }
  }
  const written = await saveResults(ctx, results, mode);
  return {
    written,
    failureReason: firstRejectionMessage(settled),
  };
}

/**
 * Check keywords via Live API, parallel devices per keyword, real-time progress.
 * Snapshots are written incrementally after each batch so partial results
 * survive batch failures. ~6s per keyword batch.
 * Billing is handled per-call by the metered client.
 */
export async function runLiveCheck(
  step: RankCheckStep,
  ctx: CheckContext,
): Promise<string | null> {
  let failureReason: string | null = null;

  for (let i = 0; i < ctx.keywords.length; i += KEYWORDS_PER_BATCH) {
    const keywordBatch = ctx.keywords.slice(i, i + KEYWORDS_PER_BATCH);
    const batchTasks = expandToTaskInputs(keywordBatch, ctx.devices);
    const batchIndex = Math.floor(i / KEYWORDS_PER_BATCH);
    const keywordsChecked = i + keywordBatch.length;

    const batchOutcome = await step.do(
      `live-batch-${batchIndex}`,
      SINGLE_ATTEMPT_STEP_CONFIG,
      async () => {
        const outcome = await checkBatchLive(ctx, batchTasks);
        // Progress for the UI; finalize recounts from the DB anyway.
        await RankTrackingRepository.updateRun(ctx.runId, {
          keywordsChecked,
        });
        return outcome;
      },
    );

    // Keep the first reason seen. Later batches usually fail the same way, and
    // the earliest one is the closest to what actually went wrong.
    failureReason ??= batchOutcome.failureReason;
  }

  return failureReason;
}

// Poll cadence for queued tasks. Standard-priority tasks usually complete in
// ~5 minutes, so the first check waits 4 minutes and polls are frequent up to
// 15 minutes. Some tasks take far longer while DataForSEO waits out Google's
// throttling. Collecting a slow task is free, while the live fallback bills
// the same pair again at ~3x the queued price, so polling continues every 15
// minutes up to an hour before stragglers fall back to the live endpoint.
// Cumulative waits: 4 / 6 / 8 / 10 / 12 / 15 / 30 / 45 / 60 minutes.
const QUEUED_POLL_INTERVALS = [
  "4 minutes",
  "2 minutes",
  "2 minutes",
  "2 minutes",
  "2 minutes",
  "3 minutes",
  "15 minutes",
  "15 minutes",
  "15 minutes",
] as const;

/** Concurrent task_get requests within a collect step. */
const TASK_GET_CONCURRENCY = 25;

/** Max task_get calls per collect round (per-invocation subrequest budget). */
const TASK_GETS_PER_COLLECT = 500;

// Collect steps may issue hundreds of task_get calls, so they get more room
// than SINGLE_ATTEMPT_STEP_CONFIG's 2-minute timeout. Unlike the metered
// steps, retrying is safe and free: task_get isn't charged and snapshot
// inserts are onConflictDoNothing.
const COLLECT_STEP_CONFIG = {
  retries: { limit: 2, delay: "10 seconds" as const },
  timeout: "5 minutes" as const,
};

interface CollectRoundOutcome {
  /** Snapshots written this round. */
  collected: number;
  /** Tasks still in DataForSEO's queue — poll again next round. */
  stillPending: PostedRankCheckTask[];
  /** Tasks DataForSEO failed — route to the live fallback. */
  failed: PostedRankCheckTask[];
}

/**
 * Fetch results for queued tasks (one free task_get each), persist completed
 * snapshots, and update run progress. Transient task_get failures stay
 * pending for the next round.
 */
async function collectQueuedRound(
  ctx: CheckContext,
  tasks: PostedRankCheckTask[],
  mode: SaveMode,
): Promise<CollectRoundOutcome> {
  const completed: RankCheckResultWithDevice[] = [];
  const stillPending: PostedRankCheckTask[] = [];
  const failed: PostedRankCheckTask[] = [];

  for (let i = 0; i < tasks.length; i += TASK_GET_CONCURRENCY) {
    const chunk = tasks.slice(i, i + TASK_GET_CONCURRENCY);
    const settled = await Promise.allSettled(
      chunk.map((task) =>
        ctx.client.serp.rankCheckTaskGet({
          taskId: task.taskId,
          provider: task.provider,
          keywordId: task.keywordId,
          keyword: task.keyword,
          targetDomain: ctx.domain,
        }),
      ),
    );
    settled.forEach((result, index) => {
      const task = chunk[index];
      if (result.status === "rejected") {
        // Transient fetch failure — try again next round.
        console.warn(
          `[rank-check] ${ctx.runId} task_get failed:`,
          result.reason,
        );
        stillPending.push(task);
      } else if (result.value.status === "pending") {
        stillPending.push(task);
      } else if (result.value.status === "failed") {
        console.warn(
          `[rank-check] ${ctx.runId} task ${task.taskId} failed: ${result.value.message}`,
        );
        failed.push(task);
      } else {
        completed.push({ ...result.value.result, device: task.device });
      }
    });
  }

  const collected = await saveResults(ctx, completed, mode);
  if (collected > 0) {
    // Progress for the UI; finalize recounts from the DB anyway.
    const snapshots = await RankTrackingRepository.getSnapshotsForRun(
      ctx.runId,
    );
    await RankTrackingRepository.updateRun(ctx.runId, {
      keywordsChecked: new Set(snapshots.map((s) => s.trackingKeywordId)).size,
    });
  }

  return { collected, stillPending, failed };
}

/** Per-run accounting for the queued path, in keyword/device task units. */
export interface QueuedCheckStats {
  /** Tasks accepted into DataForSEO's queue. */
  queueTasks: number;
  /** Task results collected from the queue within the polling window. */
  queueCollected: number;
  /** Tasks routed to the live fallback (rejected, failed, or timed out). */
  fallbackTasks: number;
  /** Fallback tasks that produced a snapshot. */
  fallbackChecked: number;
}

/**
 * Check keywords via DataForSEO's standard task queue (~30% of live cost).
 * Posts every keyword/device pair as a queued task, then polls task_get for up
 * to an hour, writing snapshots incrementally as tasks complete. Anything
 * still unfinished after the polling window — plus tasks DataForSEO rejected
 * or failed — gets one shot at the live endpoint so a run never hangs on a
 * stuck queue, unless `liveFallback` is false. Billing happens at task_post
 * (and per live-fallback call). `stepPrefix` keeps step names unique when the
 * queue is used twice in one run.
 */
export async function runQueuedCheck(
  step: RankCheckStep,
  ctx: CheckContext,
  {
    taskInputs = expandToTaskInputs(ctx.keywords, ctx.devices),
    liveFallback = true,
    stepPrefix = "",
    saveMode = "firstRead",
  }: {
    taskInputs?: RankCheckTaskInput[];
    liveFallback?: boolean;
    stepPrefix?: string;
    saveMode?: SaveMode;
  } = {},
): Promise<QueuedCheckStats> {
  // Post all tasks to the queue, <=100 per request, one metered step each.
  // A failed chunk must not abort the run — earlier chunks were already
  // charged at DataForSEO, so their results have to be collected. The failed
  // chunk's pairs go to the live fallback instead.
  let pending: PostedRankCheckTask[] = [];
  const fallback: RankCheckTaskInput[] = [];
  for (let i = 0; i < taskInputs.length; i += MAX_TASKS_PER_POST) {
    const chunk = taskInputs.slice(i, i + MAX_TASKS_PER_POST);
    const postIndex = Math.floor(i / MAX_TASKS_PER_POST);
    let posted: PostedRankCheckTask[];
    try {
      posted = await step.do(
        `${stepPrefix}post-tasks-${postIndex}`,
        SINGLE_ATTEMPT_STEP_CONFIG,
        async () =>
          ctx.client.serp.rankCheckTaskPost({
            tasks: chunk,
            locationCode: ctx.locationCode,
            languageCode: ctx.languageCode,
            depth: ctx.serpDepth,
            targetDomain: ctx.domain,
          }),
      );
    } catch (error) {
      console.warn(
        `[rank-check] ${ctx.runId} ${stepPrefix}post-tasks-${postIndex} failed:`,
        error,
      );
      fallback.push(...chunk);
      continue;
    }
    pending.push(...posted);
    if (posted.length < chunk.length) {
      const acceptedKeys = new Set(
        posted.map((t) => `${t.keywordId}:${t.device}`),
      );
      fallback.push(
        ...chunk.filter((t) => !acceptedKeys.has(`${t.keywordId}:${t.device}`)),
      );
    }
  }

  const stats: QueuedCheckStats = {
    queueTasks: pending.length,
    queueCollected: 0,
    fallbackTasks: 0,
    fallbackChecked: 0,
  };

  // Poll until everything is collected or the hour-long window closes. A
  // collect failure (past its retries) leaves that round's tasks pending for
  // the next round — or the live fallback — instead of failing the run; the
  // posted tasks are already paid for.
  for (
    let round = 0;
    round < QUEUED_POLL_INTERVALS.length && pending.length > 0;
    round++
  ) {
    await step.sleep(
      `${stepPrefix}wait-${round}`,
      QUEUED_POLL_INTERVALS[round],
    );

    // Cap task_gets per round so one collect step stays well inside the
    // per-invocation subrequest limit at the 1000-keyword config ceiling.
    const batch = pending.slice(0, TASK_GETS_PER_COLLECT);
    const overflow = pending.slice(TASK_GETS_PER_COLLECT);

    let outcome: CollectRoundOutcome;
    try {
      outcome = await step.do(
        `${stepPrefix}collect-${round}`,
        COLLECT_STEP_CONFIG,
        () => collectQueuedRound(ctx, batch, saveMode),
      );
    } catch (error) {
      console.warn(
        `[rank-check] ${ctx.runId} ${stepPrefix}collect-${round} failed:`,
        error,
      );
      continue;
    }

    stats.queueCollected += outcome.collected;
    pending = [...outcome.stillPending, ...overflow];
    fallback.push(...outcome.failed);
  }

  // Live fallback: queued tasks that never finished, failed, or were rejected
  // at post time. A straggler is double-billed (customer was metered the
  // queued post cost and now the live call too — fractions of a cent).
  // Progress isn't updated here; finalize recounts keywordsChecked from the
  // DB.
  const stragglers: RankCheckTaskInput[] = [...fallback, ...pending];
  stats.fallbackTasks = liveFallback ? stragglers.length : 0;
  if (!liveFallback || stragglers.length === 0) return stats;

  console.log(
    `[rank-check] ${ctx.runId} live fallback for ${stragglers.length} task(s)`,
  );

  for (let i = 0; i < stragglers.length; i += KEYWORDS_PER_BATCH) {
    const batch = stragglers.slice(i, i + KEYWORDS_PER_BATCH);
    const batchIndex = Math.floor(i / KEYWORDS_PER_BATCH);

    const outcome = await step.do(
      `${stepPrefix}fallback-batch-${batchIndex}`,
      SINGLE_ATTEMPT_STEP_CONFIG,
      () => checkBatchLive(ctx, batch, saveMode),
    );
    stats.fallbackChecked += outcome.written;
  }

  return stats;
}

/** How many pairs of a run were read again, and how many changed as a result. */
export interface RecheckStats {
  rechecked: number;
  replaced: number;
}

/**
 * Give each doubtful result in this run, a miss or a page that looks made up,
 * one more read (see selectPairsToRecheck for which qualify) and keep the
 * better of the two. A manual run rechecks on the live endpoint, since the user
 * is waiting on it; a scheduled run rechecks through the cheaper queue with no
 * live fallback, so the extra spend never exceeds one queued read per pair.
 */
export async function recheckDoubtfulResults(
  step: RankCheckStep,
  ctx: CheckContext,
  trigger: "manual" | "scheduled",
): Promise<RecheckStats> {
  const pairs = await step.do("recheck-select", COLLECT_STEP_CONFIG, () =>
    selectRecheckPairs({
      runId: ctx.runId,
      configId: ctx.configId,
      keywords: ctx.keywords,
      devices: deviceList(ctx.devices),
    }),
  );
  if (pairs.length === 0) return { rechecked: 0, replaced: 0 };

  console.log(
    `[rank-check] ${ctx.runId} rechecking ${pairs.length} result(s) (trigger=${trigger})`,
  );

  if (trigger === "scheduled") {
    const stats = await runQueuedCheck(step, ctx, {
      taskInputs: pairs,
      liveFallback: false,
      stepPrefix: "recheck-",
      saveMode: "secondRead",
    });
    return { rechecked: pairs.length, replaced: stats.queueCollected };
  }

  let replaced = 0;
  for (let i = 0; i < pairs.length; i += KEYWORDS_PER_BATCH) {
    const batch = pairs.slice(i, i + KEYWORDS_PER_BATCH);
    const outcome = await step.do(
      `recheck-live-batch-${Math.floor(i / KEYWORDS_PER_BATCH)}`,
      SINGLE_ATTEMPT_STEP_CONFIG,
      () => checkBatchLive(ctx, batch, "secondRead"),
    );
    replaced += outcome.written;
  }
  return { rechecked: pairs.length, replaced };
}
