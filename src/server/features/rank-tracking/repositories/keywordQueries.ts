import { and, eq, inArray, type InferInsertModel } from "drizzle-orm";
import { db } from "@/db";
import { rankTrackingConfigs, rankTrackingKeywords } from "@/db/schema";

type BatchStatement = Parameters<typeof db.batch>[0][number];

export type CopiedKeywordRow = {
  id: string;
  configId: string;
  keyword: string;
  pinnedAt: string | null;
};

// Four bound values per row keeps each multi-row insert under D1's
// 100-parameter cap.
const KEYWORD_ROWS_PER_INSERT = 20;

function keywordInserts(rows: CopiedKeywordRow[]): BatchStatement[] {
  const statements: BatchStatement[] = [];
  for (let i = 0; i < rows.length; i += KEYWORD_ROWS_PER_INSERT) {
    statements.push(
      db
        .insert(rankTrackingKeywords)
        .values(rows.slice(i, i + KEYWORD_ROWS_PER_INSERT))
        .onConflictDoNothing(),
    );
  }
  return statements;
}

/**
 * Create a tracker together with its copied keywords in one D1 batch, which
 * runs as a transaction: a failed keyword insert never leaves the new tracker
 * behind empty.
 */
export async function createConfigWithKeywords(
  config: InferInsertModel<typeof rankTrackingConfigs>,
  rows: CopiedKeywordRow[],
) {
  await db.batch([
    db.insert(rankTrackingConfigs).values(config),
    ...keywordInserts(rows),
  ]);
}

/** Reactivate an archived tracker and add copied keywords, atomically. */
export async function reactivateConfigWithKeywords(
  configId: string,
  projectId: string,
  updates: Partial<InferInsertModel<typeof rankTrackingConfigs>>,
  rows: CopiedKeywordRow[],
) {
  await db.batch([
    db
      .update(rankTrackingConfigs)
      .set(updates)
      .where(
        and(
          eq(rankTrackingConfigs.id, configId),
          eq(rankTrackingConfigs.projectId, projectId),
        ),
      ),
    ...keywordInserts(rows),
  ]);
}

// IN-list ceiling for D1, leaving room for the configId and pinnedAt binds.
const PIN_IDS_PER_UPDATE = 90;

/**
 * Pin or unpin keywords of one tracker. Ids from another tracker match no row,
 * so they are ignored. Returns the ids that changed.
 */
export async function setKeywordsPinned(
  keywordIds: string[],
  configId: string,
  pinned: boolean,
) {
  const pinnedAt = pinned ? new Date().toISOString() : null;
  const updatedIds: string[] = [];
  for (let i = 0; i < keywordIds.length; i += PIN_IDS_PER_UPDATE) {
    const updated = await db
      .update(rankTrackingKeywords)
      .set({ pinnedAt })
      .where(
        and(
          inArray(
            rankTrackingKeywords.id,
            keywordIds.slice(i, i + PIN_IDS_PER_UPDATE),
          ),
          eq(rankTrackingKeywords.configId, configId),
        ),
      )
      .returning({ id: rankTrackingKeywords.id });
    updatedIds.push(...updated.map((row) => row.id));
  }
  return updatedIds;
}
