import { and, eq, inArray, max } from "drizzle-orm";
import { db } from "@/db";
import { rankCheckRuns } from "@/db/schema";

/** D1 caps bound parameters per statement at ~100, so IN lists are chunked. */
const IN_LIST_CHUNK_SIZE = 100;

/** Each config's most recent run, keyed by config id. */
export async function getLatestRunsForConfigs(configIds: string[]) {
  const latest = new Map<
    string,
    { status: string; completedAt: string | null }
  >();
  for (let i = 0; i < configIds.length; i += IN_LIST_CHUNK_SIZE) {
    const chunk = configIds.slice(i, i + IN_LIST_CHUNK_SIZE);
    // Subquery: latest startedAt per config
    const latestStarted = db
      .select({
        configId: rankCheckRuns.configId,
        maxStartedAt: max(rankCheckRuns.startedAt).as("maxStartedAt"),
      })
      .from(rankCheckRuns)
      .where(inArray(rankCheckRuns.configId, chunk))
      .groupBy(rankCheckRuns.configId)
      .as("latestStarted");

    // Join back to get status + completedAt for each config's latest run
    const rows = await db
      .select({
        configId: rankCheckRuns.configId,
        status: rankCheckRuns.status,
        completedAt: rankCheckRuns.completedAt,
      })
      .from(rankCheckRuns)
      .innerJoin(
        latestStarted,
        and(
          eq(rankCheckRuns.configId, latestStarted.configId),
          eq(rankCheckRuns.startedAt, latestStarted.maxStartedAt),
        ),
      );

    for (const run of rows) {
      latest.set(run.configId, {
        status: run.status,
        completedAt: run.completedAt,
      });
    }
  }
  return latest;
}
