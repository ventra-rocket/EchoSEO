import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  max,
  min,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  rankCheckRuns,
  rankSnapshots,
  rankTrackingKeywords,
} from "@/db/schema";
import { toSqliteTimestamp } from "@/server/features/rank-tracking/rankTrackingTimestamps";
import { MIN_DOMAINS_TO_COMPARE } from "@/server/features/rank-tracking/suspectSerp";

/**
 * A suspect snapshot comes from a results page Google made up, so its position
 * says nothing about the site. Reads either skip it or return it without a
 * position and with `suspect` set; none hands its position on.
 */
const trusted = eq(rankSnapshots.suspect, false);

function completedRunIdsForConfig(configId: string) {
  return db
    .select({ id: rankCheckRuns.id })
    .from(rankCheckRuns)
    .where(
      and(
        eq(rankCheckRuns.configId, configId),
        eq(rankCheckRuns.status, "completed"),
      ),
    );
}

function cutoffTimestamp(sinceDays: number): string {
  return toSqliteTimestamp(
    new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000),
  );
}

/**
 * Flat per-keyword position series across completed runs, ordered oldest first.
 * `null` position = checked but not found within serpDepth (a real event, not a
 * missing check), unless `suspect`. The client pivots these rows per device.
 */
export async function getKeywordHistory(
  configId: string,
  trackingKeywordId: string,
  sinceDays: number,
) {
  const rows = await db
    .select({
      device: rankSnapshots.device,
      checkedAt: rankSnapshots.checkedAt,
      position: rankSnapshots.position,
      suspect: rankSnapshots.suspect,
    })
    .from(rankSnapshots)
    .where(
      and(
        inArray(rankSnapshots.runId, completedRunIdsForConfig(configId)),
        eq(rankSnapshots.trackingKeywordId, trackingKeywordId),
        gte(rankSnapshots.checkedAt, cutoffTimestamp(sinceDays)),
      ),
    )
    .orderBy(asc(rankSnapshots.checkedAt));
  return rows.map(withoutSuspectPosition);
}

function withoutSuspectPosition<
  T extends { position: number | null; suspect: boolean },
>(row: T): T {
  return row.suspect ? { ...row, position: null } : row;
}

/**
 * Per-run keyword-position distribution for one device, oldest first. Grouped
 * by runId (not checkedAt — snapshots in a run don't share an exact insert
 * time); the run's startedAt is the x-axis timestamp. The buckets are disjoint
 * and cover every keyword the run set out to check: a position past 20, or
 * null (not found in the tracked depth), falls into "not ranking" (derived from
 * `total`), and a keyword whose check got no trusted result is
 * `keywordsTotal - total`.
 */
export async function getConfigTrend(
  configId: string,
  device: "desktop" | "mobile",
  sinceDays: number,
) {
  return db
    .select({
      runId: rankSnapshots.runId,
      checkedAt: rankCheckRuns.startedAt,
      keywordsTotal: rankCheckRuns.keywordsTotal,
      // Conditional sums rather than a filter: a run whose reads are all
      // suspect must stay on the chart.
      total: sql<number>`sum(case when ${trusted} then 1 else 0 end)`,
      top3: sql<number>`sum(case when ${trusted} and ${rankSnapshots.position} between 1 and 3 then 1 else 0 end)`,
      top4to10: sql<number>`sum(case when ${trusted} and ${rankSnapshots.position} between 4 and 10 then 1 else 0 end)`,
      top11to20: sql<number>`sum(case when ${trusted} and ${rankSnapshots.position} between 11 and 20 then 1 else 0 end)`,
    })
    .from(rankSnapshots)
    .innerJoin(rankCheckRuns, eq(rankSnapshots.runId, rankCheckRuns.id))
    .where(
      and(
        eq(rankCheckRuns.configId, configId),
        eq(rankCheckRuns.status, "completed"),
        eq(rankCheckRuns.isSubsetRun, false),
        eq(rankSnapshots.device, device),
        // Filter on the run, not the snapshot: a run that spans the cutoff
        // must keep all its rows, or they would count as not checked.
        gte(rankCheckRuns.startedAt, cutoffTimestamp(sinceDays)),
      ),
    )
    .groupBy(
      rankSnapshots.runId,
      rankCheckRuns.startedAt,
      rankCheckRuns.keywordsTotal,
    )
    .orderBy(asc(rankCheckRuns.startedAt));
}

/**
 * Recent per-keyword positions for one device as a flat list, for the "by date"
 * history matrix. Bounded to the last `runLimit` completed runs; the client
 * pivots these into keyword rows × run (date) columns. A keyword that was
 * tracked when a run started but got no result in it gets a `checked: false`
 * cell, so "not checked" never reads as "not found" (a null position). A
 * `suspect` cell has no position either, and is not "not found".
 */
export async function getPositionMatrix(
  configId: string,
  device: "desktop" | "mobile",
  runLimit: number,
) {
  const recentRuns = db
    .select({ id: rankCheckRuns.id, startedAt: rankCheckRuns.startedAt })
    .from(rankCheckRuns)
    .where(
      and(
        eq(rankCheckRuns.configId, configId),
        eq(rankCheckRuns.status, "completed"),
        eq(rankCheckRuns.isSubsetRun, false),
      ),
    )
    .orderBy(desc(rankCheckRuns.startedAt))
    .limit(runLimit)
    .as("recent_runs");

  const [checked, notChecked] = await Promise.all([
    db
      .select({
        runId: rankSnapshots.runId,
        checkedAt: recentRuns.startedAt,
        trackingKeywordId: rankSnapshots.trackingKeywordId,
        position: rankSnapshots.position,
        suspect: rankSnapshots.suspect,
      })
      .from(rankSnapshots)
      .innerJoin(recentRuns, eq(rankSnapshots.runId, recentRuns.id))
      .where(eq(rankSnapshots.device, device))
      .orderBy(asc(recentRuns.startedAt)),
    db
      .select({
        runId: recentRuns.id,
        checkedAt: recentRuns.startedAt,
        trackingKeywordId: rankTrackingKeywords.id,
      })
      .from(recentRuns)
      .innerJoin(
        rankTrackingKeywords,
        and(
          eq(rankTrackingKeywords.configId, configId),
          lte(rankTrackingKeywords.createdAt, recentRuns.startedAt),
        ),
      )
      .leftJoin(
        rankSnapshots,
        and(
          eq(rankSnapshots.runId, recentRuns.id),
          eq(rankSnapshots.trackingKeywordId, rankTrackingKeywords.id),
          eq(rankSnapshots.device, device),
        ),
      )
      .where(isNull(rankSnapshots.id)),
  ]);

  return [
    ...checked.map((cell) => ({
      ...withoutSuspectPosition(cell),
      checked: true,
    })),
    ...notChecked.map((cell) => ({
      ...cell,
      position: null,
      checked: false,
      suspect: false,
    })),
  ];
}

/**
 * When each keyword/device last got a results page that could not be trusted,
 * and in which completed run. Pairs that never did are absent.
 */
export async function getLatestSuspectChecks(configId: string) {
  return db
    .select({
      trackingKeywordId: rankSnapshots.trackingKeywordId,
      device: rankSnapshots.device,
      // SQLite takes a bare column next to a lone max() from the max's row.
      runId: rankSnapshots.runId,
      checkedAt: sql<string>`max(${rankSnapshots.checkedAt})`,
    })
    .from(rankSnapshots)
    .where(
      and(
        inArray(rankSnapshots.runId, completedRunIdsForConfig(configId)),
        eq(rankSnapshots.suspect, true),
      ),
    )
    .groupBy(rankSnapshots.trackingKeywordId, rankSnapshots.device);
}

/**
 * The site lists a new read is compared with: per keyword/device, the latest
 * trusted and the latest suspect snapshot that kept enough sites to compare.
 */
export async function getDomainBaselines(
  configId: string,
  keywordIds: string[],
) {
  // Keeps the ids plus the other bound values under D1's 100 per statement.
  const CHUNK_SIZE = 90;
  const rows: Array<{
    trackingKeywordId: string;
    device: "desktop" | "mobile";
    topDomains: string | null;
  }> = [];
  for (let i = 0; i < keywordIds.length; i += CHUNK_SIZE) {
    const chunk = await db
      .select({
        trackingKeywordId: rankSnapshots.trackingKeywordId,
        device: rankSnapshots.device,
        // SQLite takes a bare column next to a lone max() from the max's row.
        topDomains: rankSnapshots.topDomains,
        checkedAt: max(rankSnapshots.checkedAt),
      })
      .from(rankSnapshots)
      .where(
        and(
          inArray(
            rankSnapshots.trackingKeywordId,
            keywordIds.slice(i, i + CHUNK_SIZE),
          ),
          inArray(rankSnapshots.runId, completedRunIdsForConfig(configId)),
          sql`json_array_length(${rankSnapshots.topDomains}) >= ${MIN_DOMAINS_TO_COMPARE}`,
        ),
      )
      .groupBy(
        rankSnapshots.trackingKeywordId,
        rankSnapshots.device,
        rankSnapshots.suspect,
      );
    rows.push(...chunk);
  }
  return rows;
}

/**
 * Pick one trusted snapshot per keyword+device from completed runs, using SQL
 * GROUP BY + self-join instead of loading all snapshots into JS memory.
 *
 * No keywordIds needed — scoped to the config via a completed-runs subquery,
 * so subset runs are included automatically.
 */
export async function getSnapshotsForConfig(
  configId: string,
  opts: { beforeDate?: string; order: "latest" | "earliest" },
) {
  const completedRunIds = db
    .select({ id: rankCheckRuns.id })
    .from(rankCheckRuns)
    .where(
      and(
        eq(rankCheckRuns.configId, configId),
        eq(rankCheckRuns.status, "completed"),
      ),
    );

  const aggFn = opts.order === "latest" ? max : min;

  const conditions = [inArray(rankSnapshots.runId, completedRunIds), trusted];
  if (opts.beforeDate) {
    conditions.push(lte(rankSnapshots.checkedAt, opts.beforeDate));
  }

  const grouped = db
    .select({
      trackingKeywordId: rankSnapshots.trackingKeywordId,
      device: rankSnapshots.device,
      targetCheckedAt: aggFn(rankSnapshots.checkedAt).as("target_checked_at"),
    })
    .from(rankSnapshots)
    .where(and(...conditions))
    .groupBy(rankSnapshots.trackingKeywordId, rankSnapshots.device)
    .as("grouped");

  return db
    .select({
      id: rankSnapshots.id,
      runId: rankSnapshots.runId,
      trackingKeywordId: rankSnapshots.trackingKeywordId,
      keyword: rankSnapshots.keyword,
      device: rankSnapshots.device,
      position: rankSnapshots.position,
      url: rankSnapshots.url,
      serpFeatures: rankSnapshots.serpFeatures,
      checkedAt: rankSnapshots.checkedAt,
    })
    .from(rankSnapshots)
    .innerJoin(
      grouped,
      and(
        eq(rankSnapshots.trackingKeywordId, grouped.trackingKeywordId),
        eq(rankSnapshots.device, grouped.device),
        eq(rankSnapshots.checkedAt, grouped.targetCheckedAt),
      ),
    )
    .where(and(inArray(rankSnapshots.runId, completedRunIds), trusted));
}

export async function getLatestSnapshotsForKeywords(configId: string) {
  return getSnapshotsForConfig(configId, { order: "latest" });
}

export async function getSnapshotsBeforeDate(
  configId: string,
  beforeDate: string,
) {
  return getSnapshotsForConfig(configId, { beforeDate, order: "latest" });
}

export async function getEarliestSnapshotsForKeywords(
  configId: string,
  keywordIds: string[],
) {
  if (keywordIds.length === 0) return [];

  const completedRunIds = db
    .select({ id: rankCheckRuns.id })
    .from(rankCheckRuns)
    .where(
      and(
        eq(rankCheckRuns.configId, configId),
        eq(rankCheckRuns.status, "completed"),
      ),
    );

  // D1 caps bound parameters at 100 per statement. The query binds N keyword
  // IDs plus 4 params from the completedRunIds subquery and 2 from `trusted`
  // (each referenced twice).
  const CHUNK_SIZE = 90;
  const allResults: Awaited<ReturnType<typeof getSnapshotsForConfig>> = [];

  for (let i = 0; i < keywordIds.length; i += CHUNK_SIZE) {
    const chunk = keywordIds.slice(i, i + CHUNK_SIZE);

    const grouped = db
      .select({
        trackingKeywordId: rankSnapshots.trackingKeywordId,
        device: rankSnapshots.device,
        targetCheckedAt: min(rankSnapshots.checkedAt).as("target_checked_at"),
      })
      .from(rankSnapshots)
      .where(
        and(
          inArray(rankSnapshots.runId, completedRunIds),
          trusted,
          inArray(rankSnapshots.trackingKeywordId, chunk),
        ),
      )
      .groupBy(rankSnapshots.trackingKeywordId, rankSnapshots.device)
      .as("grouped");

    const rows = await db
      .select({
        id: rankSnapshots.id,
        runId: rankSnapshots.runId,
        trackingKeywordId: rankSnapshots.trackingKeywordId,
        keyword: rankSnapshots.keyword,
        device: rankSnapshots.device,
        position: rankSnapshots.position,
        url: rankSnapshots.url,
        serpFeatures: rankSnapshots.serpFeatures,
        checkedAt: rankSnapshots.checkedAt,
      })
      .from(rankSnapshots)
      .innerJoin(
        grouped,
        and(
          eq(rankSnapshots.trackingKeywordId, grouped.trackingKeywordId),
          eq(rankSnapshots.device, grouped.device),
          eq(rankSnapshots.checkedAt, grouped.targetCheckedAt),
        ),
      )
      .where(and(inArray(rankSnapshots.runId, completedRunIds), trusted));

    allResults.push(...rows);
  }

  return allResults;
}
