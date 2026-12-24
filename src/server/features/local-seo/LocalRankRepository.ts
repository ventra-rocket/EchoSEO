import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  sql,
  type InferInsertModel,
} from "drizzle-orm";
import { db } from "@/db";
import {
  localRankKeywords,
  localRankPoints,
  localRankRuns,
  localRankTrackers,
} from "@/db/schema";
import {
  isLocalRunActive,
  type LocalPointError,
  type LocalRunStatus,
} from "@/shared/local-seo";

type TrackerInsert = InferInsertModel<typeof localRankTrackers>;
type RunInsert = InferInsertModel<typeof localRankRuns>;
type PointInsert = InferInsertModel<typeof localRankPoints>;
type BatchStatement = Parameters<typeof db.batch>[0][number];

// D1 caps one statement at 100 bound parameters; a point row binds 8.
const POINT_ROWS_PER_INSERT = 12;
const ID_CHUNK = 90;

async function runBatch(statements: BatchStatement[]) {
  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

// ---------------------------------------------------------------------------
// Trackers
// ---------------------------------------------------------------------------

async function listTrackers(projectId: string) {
  const trackers = await db
    .select()
    .from(localRankTrackers)
    .where(eq(localRankTrackers.projectId, projectId))
    .orderBy(desc(localRankTrackers.createdAt));
  if (trackers.length === 0) return [];
  const ids = trackers.map((tracker) => tracker.id);
  const [keywordCounts, latestRuns] = await Promise.all([
    db
      .select({ trackerId: localRankKeywords.trackerId, total: count() })
      .from(localRankKeywords)
      .where(inArray(localRankKeywords.trackerId, ids))
      .groupBy(localRankKeywords.trackerId),
    db
      .select({
        trackerId: localRankRuns.trackerId,
        status: localRankRuns.status,
        createdAt: localRankRuns.createdAt,
        completedAt: localRankRuns.completedAt,
      })
      .from(localRankRuns)
      .where(
        and(
          eq(localRankRuns.projectId, projectId),
          sql`${localRankRuns.createdAt} = (SELECT MAX(r2.created_at) FROM local_rank_runs r2 WHERE r2.tracker_id = ${localRankRuns.trackerId})`,
        ),
      ),
  ]);
  return trackers.map((tracker) => ({
    ...tracker,
    keywordCount:
      keywordCounts.find((row) => row.trackerId === tracker.id)?.total ?? 0,
    latestRun: latestRuns.find((run) => run.trackerId === tracker.id) ?? null,
  }));
}

async function countTrackers(projectId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(localRankTrackers)
    .where(eq(localRankTrackers.projectId, projectId));
  return row?.total ?? 0;
}

async function getTracker(projectId: string, trackerId: string) {
  const [tracker] = await db
    .select()
    .from(localRankTrackers)
    .where(
      and(
        eq(localRankTrackers.id, trackerId),
        eq(localRankTrackers.projectId, projectId),
      ),
    )
    .limit(1);
  return tracker ?? null;
}

async function getKeywords(trackerId: string) {
  return db
    .select({ id: localRankKeywords.id, keyword: localRankKeywords.keyword })
    .from(localRankKeywords)
    .where(eq(localRankKeywords.trackerId, trackerId))
    .orderBy(asc(localRankKeywords.createdAt), asc(localRankKeywords.keyword));
}

function keywordRows(trackerId: string, keywords: string[]) {
  return keywords.map((keyword) => ({
    id: crypto.randomUUID(),
    trackerId,
    keyword,
  }));
}

async function createTracker(tracker: TrackerInsert, keywords: string[]) {
  await runBatch([
    db.insert(localRankTrackers).values(tracker),
    ...chunk(keywordRows(tracker.id, keywords), 25).map((rows) =>
      db.insert(localRankKeywords).values(rows).onConflictDoNothing(),
    ),
  ]);
}

/** Replaces the tracker's settings and its keyword list in one batch. */
async function updateTracker(
  projectId: string,
  trackerId: string,
  patch: Partial<TrackerInsert>,
  keywords: string[],
) {
  await runBatch([
    db
      .update(localRankTrackers)
      .set({ ...patch, updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(localRankTrackers.id, trackerId),
          eq(localRankTrackers.projectId, projectId),
        ),
      ),
    db.delete(localRankKeywords).where(
      and(
        eq(localRankKeywords.trackerId, trackerId),
        sql`${localRankKeywords.keyword} NOT IN (${sql.join(
          keywords.map((keyword) => sql`${keyword}`),
          sql`, `,
        )})`,
      ),
    ),
    ...chunk(keywordRows(trackerId, keywords), 25).map((rows) =>
      db.insert(localRankKeywords).values(rows).onConflictDoNothing(),
    ),
  ]);
}

async function deleteTracker(projectId: string, trackerId: string) {
  await db
    .delete(localRankTrackers)
    .where(
      and(
        eq(localRankTrackers.id, trackerId),
        eq(localRankTrackers.projectId, projectId),
      ),
    );
}

// ---------------------------------------------------------------------------
// Runs and points
// ---------------------------------------------------------------------------

async function getActiveRun(projectId: string, trackerId: string) {
  const [run] = await db
    .select()
    .from(localRankRuns)
    .where(
      and(
        eq(localRankRuns.trackerId, trackerId),
        eq(localRankRuns.projectId, projectId),
        inArray(localRankRuns.status, ["queued", "running"]),
      ),
    )
    .limit(1);
  return run ?? null;
}

/**
 * Inserts the run, then its points. False, with nothing written, when another
 * run of the tracker is active (the partial unique index refuses it).
 */
async function insertRun(
  run: RunInsert,
  points: Omit<PointInsert, "runId">[],
): Promise<boolean> {
  const inserted = await db
    .insert(localRankRuns)
    .values(run)
    .onConflictDoNothing()
    .returning({ id: localRankRuns.id });
  if (inserted.length === 0) return false;
  await runBatch(
    chunk(points, POINT_ROWS_PER_INSERT).map((rows) =>
      db
        .insert(localRankPoints)
        .values(rows.map((point) => ({ ...point, runId: run.id }))),
    ),
  );
  return true;
}

async function getRun(projectId: string, runId: string) {
  const [run] = await db
    .select()
    .from(localRankRuns)
    .where(
      and(eq(localRankRuns.id, runId), eq(localRankRuns.projectId, projectId)),
    )
    .limit(1);
  return run ?? null;
}

async function listRuns(projectId: string, trackerId: string, limit: number) {
  const runs = await db
    .select()
    .from(localRankRuns)
    .where(
      and(
        eq(localRankRuns.trackerId, trackerId),
        eq(localRankRuns.projectId, projectId),
      ),
    )
    .orderBy(desc(localRankRuns.createdAt))
    .limit(limit);
  if (runs.length === 0) return [];
  const stats = await db
    .select({
      runId: localRankPoints.runId,
      completed: sql<number>`SUM(CASE WHEN ${localRankPoints.status} = 'completed' THEN 1 ELSE 0 END)`,
      failed: sql<number>`SUM(CASE WHEN ${localRankPoints.status} = 'failed' THEN 1 ELSE 0 END)`,
      found: count(localRankPoints.rank),
      top3: sql<number>`SUM(CASE WHEN ${localRankPoints.rank} <= 3 THEN 1 ELSE 0 END)`,
      rankTotal: sql<number>`COALESCE(SUM(${localRankPoints.rank}), 0)`,
    })
    .from(localRankPoints)
    .where(
      inArray(
        localRankPoints.runId,
        runs.map((run) => run.id),
      ),
    )
    .groupBy(localRankPoints.runId);
  return runs.map((run) => {
    const row = stats.find((stat) => stat.runId === run.id);
    return {
      ...run,
      completed: Number(row?.completed ?? 0),
      failed: Number(row?.failed ?? 0),
      found: Number(row?.found ?? 0),
      top3: Number(row?.top3 ?? 0),
      rankTotal: Number(row?.rankTotal ?? 0),
    };
  });
}

async function getRunPoints(runId: string) {
  return db
    .select()
    .from(localRankPoints)
    .where(eq(localRankPoints.runId, runId))
    .orderBy(
      asc(localRankPoints.keyword),
      asc(localRankPoints.row),
      asc(localRankPoints.col),
    );
}

async function getPendingPoints(runId: string) {
  return db
    .select({
      id: localRankPoints.id,
      keyword: localRankPoints.keyword,
      latitude: localRankPoints.latitude,
      longitude: localRankPoints.longitude,
    })
    .from(localRankPoints)
    .where(
      and(
        eq(localRankPoints.runId, runId),
        eq(localRankPoints.status, "pending"),
      ),
    )
    .orderBy(
      asc(localRankPoints.keyword),
      asc(localRankPoints.row),
      asc(localRankPoints.col),
    );
}

/**
 * Of the given points, those still pending under a run that is still queued or
 * running, with the service the run collects through. Null once the run is
 * closed or gone.
 */
async function getSearchablePoints(runId: string, pointIds: string[]) {
  const [run] = await db
    .select({ status: localRankRuns.status, source: localRankRuns.source })
    .from(localRankRuns)
    .where(eq(localRankRuns.id, runId))
    .limit(1);
  if (!run || !isLocalRunActive(run.status)) return null;
  const pending =
    pointIds.length === 0
      ? []
      : await db
          .select({ id: localRankPoints.id })
          .from(localRankPoints)
          .where(
            and(
              eq(localRankPoints.runId, runId),
              eq(localRankPoints.status, "pending"),
              inArray(localRankPoints.id, pointIds),
            ),
          );
  return {
    // Runs older than the column could only use DataForSEO.
    source: run.source ?? ("dataforseo" as const),
    pendingIds: new Set(pending.map((row) => row.id)),
  };
}

async function getRunStatus(runId: string) {
  const [run] = await db
    .select({ status: localRankRuns.status })
    .from(localRankRuns)
    .where(eq(localRankRuns.id, runId))
    .limit(1);
  return run?.status ?? null;
}

/** Saves a point's result once; a point already settled is left alone. */
async function completePoint(
  pointId: string,
  result: { rank: number | null; resultsCount: number; listings: string },
) {
  await db
    .update(localRankPoints)
    .set({
      ...result,
      status: "completed",
      error: null,
      collectedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(localRankPoints.id, pointId),
        eq(localRankPoints.status, "pending"),
      ),
    );
}

async function failPoints(
  runId: string,
  pointIds: string[] | "all-pending",
  error: LocalPointError,
) {
  const pending = and(
    eq(localRankPoints.runId, runId),
    eq(localRankPoints.status, "pending"),
  );
  const set = {
    status: "failed" as const,
    error,
    collectedAt: new Date().toISOString(),
  };
  if (pointIds === "all-pending") {
    await db.update(localRankPoints).set(set).where(pending);
    return;
  }
  for (const ids of chunk(pointIds, ID_CHUNK)) {
    await db
      .update(localRankPoints)
      .set(set)
      .where(and(pending, inArray(localRankPoints.id, ids)));
  }
}

async function countPointStatuses(runId: string) {
  return db
    .select({ status: localRankPoints.status, total: count() })
    .from(localRankPoints)
    .where(eq(localRankPoints.runId, runId))
    .groupBy(localRankPoints.status);
}

async function updateRun(
  runId: string,
  patch: {
    status: LocalRunStatus;
    error?: string | null;
    completedAt?: string;
  },
) {
  await db.update(localRankRuns).set(patch).where(eq(localRankRuns.id, runId));
}

export const LocalRankRepository = {
  listTrackers,
  countTrackers,
  getTracker,
  getKeywords,
  createTracker,
  updateTracker,
  deleteTracker,
  getActiveRun,
  insertRun,
  getRun,
  listRuns,
  getRunPoints,
  getPendingPoints,
  getSearchablePoints,
  getRunStatus,
  completePoint,
  failPoints,
  countPointStatuses,
  updateRun,
} as const;
