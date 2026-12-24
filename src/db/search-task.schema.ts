import { index, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";

// A page the user decided to improve for one search query. The numbers before
// and after are not stored: Search Console keeps 16 months, so both windows are
// read from it when the task is opened.
export const searchTasks = sqliteTable(
  "search_tasks",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    // Exactly as Search Console reports it, so filters on it match.
    pageUrl: text("page_url").notNull(),
    query: text("query").notNull(),
    note: text("note"),
    // YYYY-MM-DD the change went live; null while the task is open.
    changedOn: text("changed_on"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("search_tasks_project_page_query_idx").on(
      table.projectId,
      table.pageUrl,
      table.query,
    ),
    index("search_tasks_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
  ],
);
