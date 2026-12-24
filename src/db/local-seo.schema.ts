import { sql } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";
import {
  LOCAL_DISTANCE_UNITS,
  LOCAL_POINT_STATUSES,
  LOCAL_RUN_STATUSES,
  LOCAL_SCHEDULE_INTERVALS,
} from "../shared/local-seo";

// ============================================================================
// Local (Google Maps) rank grid
// ============================================================================

// One business tracked on an N×N grid around a center point.
export const localRankTrackers = sqliteTable(
  "local_rank_trackers",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    businessName: text("business_name").notNull(),
    // Google's listing id. When set it is the only thing that identifies the
    // business in results; a similarly named listing never counts.
    cid: text("cid"),
    // Optional website domain, matched together with the exact name when no
    // CID is known.
    domain: text("domain"),
    address: text("address"),
    // The grid's center: the business's pin unless the owner moved it.
    latitude: real("latitude").notNull(),
    longitude: real("longitude").notNull(),
    gridSize: integer("grid_size").notNull(),
    spacingKm: real("spacing_km").notNull(),
    distanceUnit: text("distance_unit", { enum: LOCAL_DISTANCE_UNITS })
      .notNull()
      .default("km"),
    languageCode: text("language_code").notNull(),
    // ISO country the business is in, for the owner's reference and the
    // language default; the searches themselves are pinned by coordinate.
    countryCode: text("country_code").notNull(),
    // "manual" never runs on its own: picking weekly/monthly is the opt-in.
    scheduleInterval: text("schedule_interval", {
      enum: LOCAL_SCHEDULE_INTERVALS,
    })
      .notNull()
      .default("manual"),
    nextCheckAt: text("next_check_at"),
    lastSkipReason: text("last_skip_reason"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    index("local_rank_trackers_project_idx").on(
      table.projectId,
      table.createdAt,
    ),
    index("local_rank_trackers_due_idx").on(table.nextCheckAt),
  ],
);

export const localRankKeywords = sqliteTable(
  "local_rank_keywords",
  {
    id: text("id").primaryKey(),
    trackerId: text("tracker_id")
      .notNull()
      .references(() => localRankTrackers.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    uniqueIndex("local_rank_keywords_tracker_keyword_idx").on(
      table.trackerId,
      table.keyword,
    ),
  ],
);

// One check of every keyword at every point. The area is copied onto the run
// so history stays correct after the tracker's center or spacing changes.
export const localRankRuns = sqliteTable(
  "local_rank_runs",
  {
    id: text("id").primaryKey(),
    trackerId: text("tracker_id")
      .notNull()
      .references(() => localRankTrackers.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    trigger: text("trigger", { enum: ["manual", "scheduled"] }).notNull(),
    status: text("status", { enum: LOCAL_RUN_STATUSES }).notNull(),
    gridSize: integer("grid_size").notNull(),
    spacingKm: real("spacing_km").notNull(),
    latitude: real("latitude").notNull(),
    longitude: real("longitude").notNull(),
    // The target the run matched against, as it was when the run started.
    cid: text("cid"),
    businessName: text("business_name").notNull(),
    domain: text("domain"),
    pointsTotal: integer("points_total").notNull(),
    // Which service searched Maps. Null on runs older than this column.
    source: text("source", { enum: ["brightdata", "dataforseo"] }),
    error: text("error"),
    createdAt: text("created_at").notNull(),
    completedAt: text("completed_at"),
  },
  (table) => [
    index("local_rank_runs_tracker_created_idx").on(
      table.trackerId,
      table.createdAt,
    ),
    index("local_rank_runs_project_idx").on(table.projectId),
    uniqueIndex("local_rank_runs_one_active_idx")
      .on(table.trackerId)
      .where(sql`${table.status} IN ('queued', 'running')`),
  ],
);

// One paid search: one keyword at one grid point.
export const localRankPoints = sqliteTable(
  "local_rank_points",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => localRankRuns.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    row: integer("row").notNull(),
    col: integer("col").notNull(),
    latitude: real("latitude").notNull(),
    longitude: real("longitude").notNull(),
    status: text("status", { enum: LOCAL_POINT_STATUSES }).notNull(),
    // The business's position among unpaid listings; null when not found.
    rank: integer("rank"),
    resultsCount: integer("results_count"),
    // JSON array of the listings returned (LocalListing[]), sponsored ones
    // included and marked, so competitors can be read back per point.
    listings: text("listings"),
    error: text("error"),
    collectedAt: text("collected_at"),
  },
  (table) => [
    uniqueIndex("local_rank_points_run_keyword_cell_idx").on(
      table.runId,
      table.keyword,
      table.row,
      table.col,
    ),
    index("local_rank_points_run_status_idx").on(table.runId, table.status),
  ],
);
