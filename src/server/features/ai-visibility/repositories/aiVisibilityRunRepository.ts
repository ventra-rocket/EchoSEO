import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { chunk, reverse } from "remeda";
import { db } from "@/db";
import {
  aiVisibilityAnswers,
  aiVisibilityCitations,
  aiVisibilityMentions,
  aiVisibilityPrompts,
  aiVisibilityRuns,
} from "@/db/schema";
import type { AiAnswerSource } from "@/shared/ai-answer-source";
import type { AiVisibilityEngine } from "@/shared/ai-visibility";
import type { AiVisibilityAnswerStatus } from "@/types/schemas/ai-visibility";
import type {
  AiVisibilityCitation,
  AiVisibilityMatch,
} from "../aiVisibilityMatching";

// D1 binds at most 100 parameters per statement.
const MAX_BOUND_PARAMS = 90;
const ACTIVE_STATUSES = ["queued", "running"] as const;

type BatchStatement = Parameters<typeof db.batch>[0][number];

/**
 * Inserts the run and one pending answer per prompt and engine in one batch,
 * so a failed answer insert never leaves a run that blocks the tracker.
 * Returns false when the tracker already has an active run: the partial
 * unique index on active runs rejects the INSERT, which is the "already
 * running" signal.
 */
async function tryCreateRun(input: {
  runId: string;
  trackerId: string;
  projectId: string;
  trigger: "manual" | "scheduled";
  answers: { promptId: string; engine: AiVisibilityEngine }[];
}): Promise<boolean> {
  const runInsert = db.insert(aiVisibilityRuns).values({
    id: input.runId,
    trackerId: input.trackerId,
    projectId: input.projectId,
    trigger: input.trigger,
    status: "queued",
    answersTotal: input.answers.length,
    createdAt: new Date().toISOString(),
  });
  // Four columns per row.
  const answerInserts = chunk(input.answers, 20).map((rows) =>
    db.insert(aiVisibilityAnswers).values(
      rows.map((row) => ({
        id: crypto.randomUUID(),
        runId: input.runId,
        promptId: row.promptId,
        engine: row.engine,
      })),
    ),
  );
  try {
    await db.batch([runInsert, ...answerInserts]);
    return true;
  } catch (error) {
    // The batch rolled back. With an active run in place this was the
    // one-active-run index; anything else is a real failure.
    if (await getActiveRun(input.trackerId)) return false;
    throw error;
  }
}

async function getActiveRun(trackerId: string) {
  const [row] = await db
    .select()
    .from(aiVisibilityRuns)
    .where(
      and(
        eq(aiVisibilityRuns.trackerId, trackerId),
        inArray(aiVisibilityRuns.status, [...ACTIVE_STATUSES]),
      ),
    )
    .limit(1);
  return row ?? null;
}

async function getRun(runId: string) {
  const [row] = await db
    .select()
    .from(aiVisibilityRuns)
    .where(eq(aiVisibilityRuns.id, runId))
    .limit(1);
  return row ?? null;
}

/** queued → running. False when the run is no longer queued. */
async function markRunRunning(runId: string) {
  const rows = await db
    .update(aiVisibilityRuns)
    .set({ status: "running" })
    .where(
      and(
        eq(aiVisibilityRuns.id, runId),
        eq(aiVisibilityRuns.status, "queued"),
      ),
    )
    .returning({ id: aiVisibilityRuns.id });
  return rows.length > 0;
}

/** Fails the run and its unanswered rows if it is still active. Idempotent. */
async function failRunIfActive(runId: string, errorCode: string) {
  await failPendingAnswers(runId, errorCode);
  await db
    .update(aiVisibilityRuns)
    .set({
      status: "failed",
      errorCode,
      completedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(aiVisibilityRuns.id, runId),
        inArray(aiVisibilityRuns.status, [...ACTIVE_STATUSES]),
      ),
    );
}

async function listPendingAnswers(runId: string) {
  return db
    .select({
      id: aiVisibilityAnswers.id,
      engine: aiVisibilityAnswers.engine,
      prompt: aiVisibilityPrompts.text,
    })
    .from(aiVisibilityAnswers)
    .innerJoin(
      aiVisibilityPrompts,
      eq(aiVisibilityPrompts.id, aiVisibilityAnswers.promptId),
    )
    .where(
      and(
        eq(aiVisibilityAnswers.runId, runId),
        eq(aiVisibilityAnswers.status, "pending"),
      ),
    )
    .orderBy(aiVisibilityAnswers.engine, aiVisibilityAnswers.id);
}

/**
 * Saves one collected answer with its citations and brand results in one
 * batch (a transaction): the rows are inserted only while the answer is still
 * pending, and the status flips last. A failing insert rolls the whole save
 * back, so an answer is never `completed` without its evidence, and an answer
 * saved or failed once is never overwritten or duplicated.
 */
async function saveAnswer(input: {
  answerId: string;
  source: AiAnswerSource;
  status: "completed" | "not_shown";
  answerText: string;
  modelName: string | null;
  citations: AiVisibilityCitation[];
  matches: AiVisibilityMatch[];
}): Promise<boolean> {
  const stillPending = sql`EXISTS (SELECT 1 FROM ai_visibility_answers WHERE id = ${input.answerId} AND status = 'pending')`;
  // Values follow each table's column order. Built with `db.insert` because D1
  // refuses raw `db.run` statements in a batch.
  const citationInserts = input.citations.map((citation) =>
    db
      .insert(aiVisibilityCitations)
      .select(
        sql`SELECT ${crypto.randomUUID()}, ${input.answerId}, ${citation.url}, ${citation.domain}, ${citation.title}, ${citation.position} WHERE ${stillPending}`,
      ),
  );
  const mentionInserts = input.matches.map((match) =>
    db
      .insert(aiVisibilityMentions)
      .select(
        sql`SELECT ${crypto.randomUUID()}, ${input.answerId}, ${match.name}, ${match.domain}, ${match.own ? 1 : 0}, ${match.mentioned ? 1 : 0}, ${match.cited ? 1 : 0}, ${match.firstMention} WHERE ${stillPending}`,
      ),
  );
  const statusUpdate = db
    .update(aiVisibilityAnswers)
    .set({
      status: input.status,
      source: input.source,
      answerText: input.answerText,
      modelName: input.modelName,
      collectedAt: new Date().toISOString(),
      errorCode: null,
    })
    .where(
      and(
        eq(aiVisibilityAnswers.id, input.answerId),
        eq(aiVisibilityAnswers.status, "pending"),
      ),
    )
    .returning({ id: aiVisibilityAnswers.id });
  const [first, ...rest]: BatchStatement[] = [
    ...citationInserts,
    ...mentionInserts,
    statusUpdate,
  ];
  const results = await db.batch([first, ...rest]);
  // The status flip is last; its RETURNING rows say whether this save won.
  const updated: unknown = results[results.length - 1];
  return Array.isArray(updated) && updated.length > 0;
}

/** Pending answers of the run, by id: what is still worth paying for. */
async function listPendingAnswerIds(runId: string) {
  const rows = await db
    .select({ id: aiVisibilityAnswers.id })
    .from(aiVisibilityAnswers)
    .where(
      and(
        eq(aiVisibilityAnswers.runId, runId),
        eq(aiVisibilityAnswers.status, "pending"),
      ),
    );
  return new Set(rows.map((row) => row.id));
}

async function isAnswerPending(answerId: string) {
  const [row] = await db
    .select({ id: aiVisibilityAnswers.id })
    .from(aiVisibilityAnswers)
    .where(
      and(
        eq(aiVisibilityAnswers.id, answerId),
        eq(aiVisibilityAnswers.status, "pending"),
      ),
    )
    .limit(1);
  return row !== undefined;
}

/** Fails the run's pending answers of these engines. */
async function failPendingEngines(
  runId: string,
  errorCode: string,
  engines: AiVisibilityEngine[],
) {
  await db
    .update(aiVisibilityAnswers)
    .set({ status: "failed", errorCode })
    .where(
      and(
        eq(aiVisibilityAnswers.runId, runId),
        eq(aiVisibilityAnswers.status, "pending"),
        inArray(aiVisibilityAnswers.engine, engines),
      ),
    );
}

/** Fails the named pending answers, or every pending answer of the run. */
async function failPendingAnswers(
  runId: string,
  errorCode: string,
  answerIds?: string[],
) {
  const base = and(
    eq(aiVisibilityAnswers.runId, runId),
    eq(aiVisibilityAnswers.status, "pending"),
  );
  const update = (where: SQL | undefined) =>
    db
      .update(aiVisibilityAnswers)
      .set({ status: "failed", errorCode })
      .where(where);
  if (!answerIds) {
    await update(base);
    return;
  }
  for (const ids of chunk(answerIds, MAX_BOUND_PARAMS)) {
    await update(and(base, inArray(aiVisibilityAnswers.id, ids)));
  }
}

/**
 * Closes the run: answers still pending fail as not collected, then the run is
 * completed (every answer arrived), partial (some did) or failed (none did).
 * An engine that had nothing to show did answer.
 */
async function finalizeRun(runId: string) {
  await failPendingAnswers(runId, "NOT_COLLECTED");
  const counts = await db
    .select({
      status: aiVisibilityAnswers.status,
      count: sql<number>`count(*)`,
    })
    .from(aiVisibilityAnswers)
    .where(eq(aiVisibilityAnswers.runId, runId))
    .groupBy(aiVisibilityAnswers.status);
  const countOf = (status: AiVisibilityAnswerStatus) =>
    counts.find((row) => row.status === status)?.count ?? 0;
  const answered = countOf("completed") + countOf("not_shown");
  const failed = countOf("failed");
  const status =
    answered === 0 ? "failed" : failed === 0 ? "completed" : "partial";
  await db
    .update(aiVisibilityRuns)
    .set({ status, completedAt: new Date().toISOString() })
    .where(
      and(
        eq(aiVisibilityRuns.id, runId),
        inArray(aiVisibilityRuns.status, [...ACTIVE_STATUSES]),
      ),
    );
  return status;
}

// ---------------------------------------------------------------------------
// Results (project-scoped reads)
// ---------------------------------------------------------------------------

/** The newest runs of the project, oldest first. */
async function listRecentRuns(projectId: string, limit: number) {
  const rows = await db
    .select()
    .from(aiVisibilityRuns)
    .where(eq(aiVisibilityRuns.projectId, projectId))
    .orderBy(desc(aiVisibilityRuns.createdAt), desc(aiVisibilityRuns.id))
    .limit(limit);
  return reverse(rows);
}

async function listAnswersForRuns(runIds: string[]) {
  const results: {
    id: string;
    runId: string;
    promptId: string;
    engine: AiVisibilityEngine;
    status: AiVisibilityAnswerStatus;
  }[] = [];
  for (const ids of chunk(runIds, MAX_BOUND_PARAMS)) {
    results.push(
      ...(await db
        .select({
          id: aiVisibilityAnswers.id,
          runId: aiVisibilityAnswers.runId,
          promptId: aiVisibilityAnswers.promptId,
          engine: aiVisibilityAnswers.engine,
          status: aiVisibilityAnswers.status,
        })
        .from(aiVisibilityAnswers)
        .where(inArray(aiVisibilityAnswers.runId, ids))),
    );
  }
  return results;
}

async function listMentionsForAnswers(answerIds: string[]) {
  const results: (typeof aiVisibilityMentions.$inferSelect)[] = [];
  for (const ids of chunk(answerIds, MAX_BOUND_PARAMS)) {
    results.push(
      ...(await db
        .select()
        .from(aiVisibilityMentions)
        .where(inArray(aiVisibilityMentions.answerId, ids))),
    );
  }
  return results;
}

async function listCitationsForAnswers(answerIds: string[]) {
  const results: (typeof aiVisibilityCitations.$inferSelect)[] = [];
  for (const ids of chunk(answerIds, MAX_BOUND_PARAMS)) {
    results.push(
      ...(await db
        .select()
        .from(aiVisibilityCitations)
        .where(inArray(aiVisibilityCitations.answerId, ids))),
    );
  }
  return results;
}

/** One prompt's answers, newest run first, scoped to the project. */
async function listPromptAnswers(
  projectId: string,
  promptId: string,
  limit: number,
) {
  return db
    .select({
      id: aiVisibilityAnswers.id,
      runId: aiVisibilityAnswers.runId,
      engine: aiVisibilityAnswers.engine,
      status: aiVisibilityAnswers.status,
      source: aiVisibilityAnswers.source,
      answerText: aiVisibilityAnswers.answerText,
      modelName: aiVisibilityAnswers.modelName,
      errorCode: aiVisibilityAnswers.errorCode,
      collectedAt: aiVisibilityAnswers.collectedAt,
      runCreatedAt: aiVisibilityRuns.createdAt,
    })
    .from(aiVisibilityAnswers)
    .innerJoin(
      aiVisibilityRuns,
      eq(aiVisibilityRuns.id, aiVisibilityAnswers.runId),
    )
    .where(
      and(
        eq(aiVisibilityAnswers.promptId, promptId),
        eq(aiVisibilityRuns.projectId, projectId),
      ),
    )
    .orderBy(desc(aiVisibilityRuns.createdAt), aiVisibilityAnswers.engine)
    .limit(limit);
}

export const AiVisibilityRunRepository = {
  tryCreateRun,
  getActiveRun,
  getRun,
  markRunRunning,
  failRunIfActive,
  listPendingAnswers,
  saveAnswer,
  listPendingAnswerIds,
  isAnswerPending,
  failPendingAnswers,
  failPendingEngines,
  finalizeRun,
  listRecentRuns,
  listAnswersForRuns,
  listMentionsForAnswers,
  listCitationsForAnswers,
  listPromptAnswers,
};
