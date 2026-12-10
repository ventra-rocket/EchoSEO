import { primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { organization, user } from "./better-auth-schema";

/**
 * Project scopes for workspace teammates (hosted mode).
 *
 * A row limits one user, inside one organization, to the listed projects; no row
 * means every project in the organization, which is how every existing member
 * keeps working. The limit is stored as a single row holding the id list (JSON
 * array) rather than one row per project so that an empty or emptied list still
 * limits the member to nothing: if the limit were "has any pick rows", deleting
 * the last picked project would cascade the member into seeing everything.
 *
 * Keyed by (organization, user) rather than by the Better Auth member id so the
 * scope can be written before the member row exists (the invitation-accept hook
 * runs before Better Auth creates the member); a removed member's leftover scope
 * grants nothing, because project access also requires live membership.
 */
export const memberProjectScopes = sqliteTable(
  "member_project_scopes",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectIds: text("project_ids", { mode: "json" })
      .$type<string[]>()
      .notNull(),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.userId] })],
);

/**
 * The scope a pending invitation will grant, keyed by the invitee's lower-cased
 * email (Better Auth lower-cases invitation emails). It is staged before the
 * invitation is created and copied onto the member when they accept, so there is
 * no moment where an accepted limited invitation opens every project.
 */
export const invitationProjectScopes = sqliteTable(
  "invitation_project_scopes",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    projectIds: text("project_ids", { mode: "json" })
      .$type<string[]>()
      .notNull(),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.email] })],
);
