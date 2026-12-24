import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";

/** Engines a tracker can ask. Mirrors PROMPT_EXPLORER_MODELS. */
const AI_VISIBILITY_ENGINE_VALUES = [
  "chat_gpt",
  "claude",
  "gemini",
  "perplexity",
  "google_ai_overview",
  "google_ai_mode",
] as const;

type AiVisibilityCompetitorRow = {
  name: string;
  domain: string;
  aliases: string[];
};

// One tracker per project: the brand to look for, its competitors, the engines
// to ask and the opt-in weekly schedule. Brand and competitor details are
// copied onto each answer's mention rows when it is matched, so a later edit
// never rewrites history.
export const aiVisibilityTrackers = sqliteTable(
  "ai_visibility_trackers",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    brandName: text("brand_name").notNull(),
    brandDomain: text("brand_domain").notNull(),
    brandAliases: text("brand_aliases", { mode: "json" })
      .$type<string[]>()
      .notNull(),
    competitors: text("competitors", { mode: "json" })
      .$type<AiVisibilityCompetitorRow[]>()
      .notNull(),
    engines: text("engines", { mode: "json" })
      .$type<(typeof AI_VISIBILITY_ENGINE_VALUES)[number][]>()
      .notNull(),
    webSearchCountryCode: text("web_search_country_code"),
    scheduleEnabled: integer("schedule_enabled", { mode: "boolean" })
      .notNull()
      .default(false),
    nextCheckAt: text("next_check_at"),
    lastSkipReason: text("last_skip_reason"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("ai_visibility_trackers_project_idx").on(t.projectId),
    index("ai_visibility_trackers_due_idx").on(
      t.scheduleEnabled,
      t.nextCheckAt,
    ),
  ],
);

// Prompt text never changes in place: editing the text archives the prompt and
// adds a new one, so stored answers always belong to the text they answered.
export const aiVisibilityPrompts = sqliteTable(
  "ai_visibility_prompts",
  {
    id: text("id").primaryKey(),
    trackerId: text("tracker_id")
      .notNull()
      .references(() => aiVisibilityTrackers.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    topic: text("topic"),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("ai_visibility_prompts_tracker_idx").on(t.trackerId)],
);

// A partial unique index allows one queued or running check per tracker, like
// rank_check_runs: a failed INSERT is the "already running" signal.
export const aiVisibilityRuns = sqliteTable(
  "ai_visibility_runs",
  {
    id: text("id").primaryKey(),
    trackerId: text("tracker_id")
      .notNull()
      .references(() => aiVisibilityTrackers.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    trigger: text("trigger", { enum: ["manual", "scheduled"] }).notNull(),
    status: text("status", {
      enum: ["queued", "running", "completed", "partial", "failed"],
    })
      .notNull()
      .default("queued"),
    answersTotal: integer("answers_total").notNull(),
    errorCode: text("error_code"),
    createdAt: text("created_at").notNull(),
    completedAt: text("completed_at"),
  },
  (t) => [
    index("ai_visibility_runs_project_created_idx").on(
      t.projectId,
      t.createdAt,
    ),
    uniqueIndex("ai_visibility_runs_one_active_idx")
      .on(t.trackerId)
      .where(sql`${t.status} IN ('queued', 'running')`),
  ],
);

// One answer per prompt and engine in a run, created pending when the run
// starts so the run's size is its row count and a step that dies leaves rows
// for finalize to fail instead of silently missing ones.
export const aiVisibilityAnswers = sqliteTable(
  "ai_visibility_answers",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => aiVisibilityRuns.id, { onDelete: "cascade" }),
    promptId: text("prompt_id")
      .notNull()
      .references(() => aiVisibilityPrompts.id, { onDelete: "cascade" }),
    engine: text("engine", { enum: AI_VISIBILITY_ENGINE_VALUES }).notNull(),
    // not_shown: Google had no AI Overview for the prompt. Neither a mention nor
    // a miss, so it counts toward no rate.
    status: text("status", {
      enum: ["pending", "completed", "not_shown", "failed"],
    })
      .notNull()
      .default("pending"),
    // Which service asked the engine. Null on answers older than this column.
    source: text("source", { enum: ["cloro", "openrouter", "dataforseo"] }),
    answerText: text("answer_text"),
    modelName: text("model_name"),
    errorCode: text("error_code"),
    collectedAt: text("collected_at"),
  },
  (t) => [
    uniqueIndex("ai_visibility_answers_run_prompt_engine_idx").on(
      t.runId,
      t.promptId,
      t.engine,
    ),
    index("ai_visibility_answers_prompt_idx").on(t.promptId),
  ],
);

// Pages an answer cites, in the engine's order.
export const aiVisibilityCitations = sqliteTable(
  "ai_visibility_citations",
  {
    id: text("id").primaryKey(),
    answerId: text("answer_id")
      .notNull()
      .references(() => aiVisibilityAnswers.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    domain: text("domain").notNull(),
    title: text("title"),
    position: integer("position").notNull(),
  },
  (t) => [index("ai_visibility_citations_answer_idx").on(t.answerId)],
);

// Each brand's result in one answer (own brand and every competitor).
export const aiVisibilityMentions = sqliteTable(
  "ai_visibility_mentions",
  {
    id: text("id").primaryKey(),
    answerId: text("answer_id")
      .notNull()
      .references(() => aiVisibilityAnswers.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    domain: text("domain").notNull(),
    own: integer("own", { mode: "boolean" }).notNull(),
    mentioned: integer("mentioned", { mode: "boolean" }).notNull(),
    cited: integer("cited", { mode: "boolean" }).notNull(),
    // Character offset of the first mention in the answer's plain text.
    firstMention: integer("first_mention"),
  },
  (t) => [
    uniqueIndex("ai_visibility_mentions_answer_domain_idx").on(
      t.answerId,
      t.domain,
    ),
  ],
);
