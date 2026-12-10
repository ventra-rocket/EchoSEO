import { and, asc, eq, isNotNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { localRankTrackers, projects } from "@/db/schema";

// Queries the local rank grid's cron runs: which trackers are due, and the
// compare-and-set that claims one slot.

export async function getDueTrackers(nowIso: string, limit: number) {
  return db
    .select({
      tracker: localRankTrackers,
      organizationId: projects.organizationId,
    })
    .from(localRankTrackers)
    .innerJoin(projects, eq(projects.id, localRankTrackers.projectId))
    .where(
      and(
        ne(localRankTrackers.scheduleInterval, "manual"),
        isNotNull(localRankTrackers.nextCheckAt),
        lte(localRankTrackers.nextCheckAt, nowIso),
        sql`${projects.archivedAt} IS NULL`,
      ),
    )
    .orderBy(asc(localRankTrackers.nextCheckAt))
    .limit(limit);
}

/** Compare-and-set on the observed due time; false when it changed. */
export async function claimDueTracker(input: {
  trackerId: string;
  observedNextCheckAt: string;
  nextCheckAt: string;
  lastSkipReason: string | null;
}) {
  const claimed = await db
    .update(localRankTrackers)
    .set({
      nextCheckAt: input.nextCheckAt,
      lastSkipReason: input.lastSkipReason,
    })
    .where(
      and(
        eq(localRankTrackers.id, input.trackerId),
        eq(localRankTrackers.nextCheckAt, input.observedNextCheckAt),
      ),
    )
    .returning({ id: localRankTrackers.id });
  return claimed.length > 0;
}
