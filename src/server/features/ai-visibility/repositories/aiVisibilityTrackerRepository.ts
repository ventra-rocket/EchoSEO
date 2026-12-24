import {
  and,
  asc,
  eq,
  isNotNull,
  isNull,
  lte,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import {
  aiVisibilityPrompts,
  aiVisibilityTrackers,
  projects,
} from "@/db/schema";

// Every user-facing query takes the projectId the request already authorized
// (getAccessibleProject in the server-function middleware or the MCP auth
// wrapper) and filters on it, so an id from another project matches nothing.

export type AiVisibilityTrackerRow = typeof aiVisibilityTrackers.$inferSelect;
type TrackerValues = Pick<
  AiVisibilityTrackerRow,
  | "brandName"
  | "brandDomain"
  | "brandAliases"
  | "competitors"
  | "engines"
  | "webSearchCountryCode"
  | "scheduleEnabled"
  | "nextCheckAt"
>;

async function getTracker(projectId: string) {
  const [row] = await db
    .select()
    .from(aiVisibilityTrackers)
    .where(eq(aiVisibilityTrackers.projectId, projectId))
    .limit(1);
  return row ?? null;
}

async function upsertTracker(projectId: string, values: TrackerValues) {
  const now = new Date().toISOString();
  const [row] = await db
    .insert(aiVisibilityTrackers)
    .values({
      id: crypto.randomUUID(),
      projectId,
      ...values,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: aiVisibilityTrackers.projectId,
      // A changed schedule clears the last skip badge; the next tick re-earns it.
      set: { ...values, lastSkipReason: null, updatedAt: now },
    })
    .returning();
  return row;
}

async function listActivePrompts(projectId: string) {
  return db
    .select()
    .from(aiVisibilityPrompts)
    .where(
      and(
        eq(aiVisibilityPrompts.projectId, projectId),
        eq(aiVisibilityPrompts.archived, false),
      ),
    )
    .orderBy(asc(aiVisibilityPrompts.createdAt), asc(aiVisibilityPrompts.id));
}

type NewPrompt = {
  trackerId: string;
  projectId: string;
  text: string;
  topic: string | null;
};

/**
 * Inserts the prompt when `condition` holds. Built with `db.insert` because D1
 * refuses raw `db.run` statements in a batch. The values follow the table's
 * column order.
 */
function promptInsert(
  id: string,
  row: NewPrompt,
  createdAt: string,
  condition: SQL = sql`1`,
) {
  return db
    .insert(aiVisibilityPrompts)
    .select(
      sql`SELECT ${id}, ${row.trackerId}, ${row.projectId}, ${row.text}, ${row.topic}, 0, ${createdAt} WHERE ${condition}`,
    );
}

/**
 * Inserts all of `rows` or none, never taking the project past `cap` active
 * prompts. One batch (a transaction): the first row checks the active count
 * plus the whole request against the cap at write time, so two concurrent
 * requests cannot both pass a stale count, and every later row is inserted
 * only if the first one was. Returns false when the cap refused the request.
 */
async function insertPromptsWithinCap(
  projectId: string,
  rows: NewPrompt[],
  cap: number,
): Promise<boolean> {
  if (rows.length === 0) return true;
  const createdAt = new Date().toISOString();
  const ids = rows.map(() => crypto.randomUUID());
  const [first, ...rest] = rows.map((row, index) =>
    promptInsert(
      ids[index],
      row,
      createdAt,
      index === 0
        ? sql`(SELECT count(*) FROM ai_visibility_prompts WHERE project_id = ${projectId} AND archived = 0) + ${rows.length} <= ${cap}`
        : sql`EXISTS (SELECT 1 FROM ai_visibility_prompts WHERE id = ${ids[0]})`,
    ),
  );
  await db.batch([first, ...rest]);
  const [inserted] = await db
    .select({ id: aiVisibilityPrompts.id })
    .from(aiVisibilityPrompts)
    .where(eq(aiVisibilityPrompts.id, ids[0]))
    .limit(1);
  return inserted !== undefined;
}

/** Archives a prompt and tracks its new text in one transaction. */
async function replacePrompt(
  projectId: string,
  promptId: string,
  row: NewPrompt,
) {
  await db.batch([
    db
      .update(aiVisibilityPrompts)
      .set({ archived: true })
      .where(
        and(
          eq(aiVisibilityPrompts.id, promptId),
          eq(aiVisibilityPrompts.projectId, projectId),
        ),
      ),
    promptInsert(crypto.randomUUID(), row, new Date().toISOString()),
  ]);
}

async function getActivePrompt(projectId: string, promptId: string) {
  const [row] = await db
    .select()
    .from(aiVisibilityPrompts)
    .where(
      and(
        eq(aiVisibilityPrompts.id, promptId),
        eq(aiVisibilityPrompts.projectId, projectId),
        eq(aiVisibilityPrompts.archived, false),
      ),
    )
    .limit(1);
  return row ?? null;
}

async function updatePromptTopic(
  projectId: string,
  promptId: string,
  topic: string | null,
) {
  await db
    .update(aiVisibilityPrompts)
    .set({ topic })
    .where(
      and(
        eq(aiVisibilityPrompts.id, promptId),
        eq(aiVisibilityPrompts.projectId, projectId),
      ),
    );
}

/** Archived, not deleted: past answers keep the prompt they answered. */
async function archivePrompt(projectId: string, promptId: string) {
  const rows = await db
    .update(aiVisibilityPrompts)
    .set({ archived: true })
    .where(
      and(
        eq(aiVisibilityPrompts.id, promptId),
        eq(aiVisibilityPrompts.projectId, projectId),
        eq(aiVisibilityPrompts.archived, false),
      ),
    )
    .returning({ id: aiVisibilityPrompts.id });
  return rows.length > 0;
}

// ---------------------------------------------------------------------------
// Scheduling (trusted cron context)
// ---------------------------------------------------------------------------

/** Bounds the cron's per-tick reads; the rest stay due for the next tick. */
const DUE_TRACKERS_PER_TICK = 50;

async function getDueTrackers(nowIso: string) {
  return db
    .select({
      id: aiVisibilityTrackers.id,
      projectId: aiVisibilityTrackers.projectId,
      engines: aiVisibilityTrackers.engines,
      nextCheckAt: aiVisibilityTrackers.nextCheckAt,
      organizationId: projects.organizationId,
    })
    .from(aiVisibilityTrackers)
    .innerJoin(projects, eq(projects.id, aiVisibilityTrackers.projectId))
    .where(
      and(
        eq(aiVisibilityTrackers.scheduleEnabled, true),
        isNotNull(aiVisibilityTrackers.nextCheckAt),
        lte(aiVisibilityTrackers.nextCheckAt, nowIso),
        isNull(projects.archivedAt),
      ),
    )
    .orderBy(
      asc(aiVisibilityTrackers.nextCheckAt),
      asc(aiVisibilityTrackers.id),
    )
    .limit(DUE_TRACKERS_PER_TICK);
}

/**
 * Compare-and-set on the observed due time: a tracker is claimed by exactly
 * one tick, and a user edit landing in between wins.
 */
async function claimDueTracker(input: {
  trackerId: string;
  observedNextCheckAt: string;
  nextCheckAt: string;
  lastSkipReason?: string | null;
}) {
  const rows = await db
    .update(aiVisibilityTrackers)
    .set({
      nextCheckAt: input.nextCheckAt,
      ...(input.lastSkipReason !== undefined
        ? { lastSkipReason: input.lastSkipReason }
        : {}),
    })
    .where(
      and(
        eq(aiVisibilityTrackers.id, input.trackerId),
        eq(aiVisibilityTrackers.scheduleEnabled, true),
        eq(aiVisibilityTrackers.nextCheckAt, input.observedNextCheckAt),
      ),
    )
    .returning({ id: aiVisibilityTrackers.id });
  return rows.length > 0;
}

export const AiVisibilityTrackerRepository = {
  getTracker,
  upsertTracker,
  listActivePrompts,
  insertPromptsWithinCap,
  replacePrompt,
  getActivePrompt,
  updatePromptTopic,
  archivePrompt,
  getDueTrackers,
  claimDueTracker,
};
