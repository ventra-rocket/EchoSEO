import { and, eq, exists, sql } from "drizzle-orm";
import { db } from "@/db";
import { member } from "@/db/better-auth-schema";
import { gscConnections } from "@/db/schema";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";

export type GscConnection = typeof gscConnections.$inferSelect;

/**
 * The project's connection, while the member who made it still belongs to the
 * workspace. A connection reads Search Console through its connector's own
 * Google grant, so once that member is removed the workspace they left must
 * stop reading their account. Only hosted mode has member rows; the delegated
 * single-user modes have nobody to leave, so they filter nothing.
 */
async function getByProjectId(
  projectId: string,
): Promise<GscConnection | null> {
  const connectorIsMember = (await isHostedServerAuthMode())
    ? exists(
        db
          .select({ id: member.id })
          .from(member)
          .where(
            and(
              eq(member.userId, gscConnections.connectedByUserId),
              eq(member.organizationId, gscConnections.organizationId),
            ),
          ),
      )
    : undefined;
  const rows = await db
    .select()
    .from(gscConnections)
    .where(and(eq(gscConnections.projectId, projectId), connectorIsMember))
    .limit(1);
  return rows[0] ?? null;
}

async function upsert(input: {
  projectId: string;
  organizationId: string;
  siteUrl: string;
  connectedByUserId: string;
  connectedAccountEmail: string | null;
}): Promise<GscConnection> {
  const [row] = await db
    .insert(gscConnections)
    .values({ id: crypto.randomUUID(), ...input })
    .onConflictDoUpdate({
      target: gscConnections.projectId,
      set: {
        siteUrl: input.siteUrl,
        organizationId: input.organizationId,
        connectedByUserId: input.connectedByUserId,
        connectedAccountEmail: input.connectedAccountEmail,
        updatedAt: sql`(current_timestamp)`,
      },
    })
    .returning();
  if (!row) {
    throw new Error("Failed to upsert gsc_connection");
  }
  return row;
}

/**
 * Every property this organization already has bound to a project.
 *
 * The importer's duplicate check: a property is "already imported" when some
 * project in the org is connected to it, which is stricter and more truthful
 * than matching on project name or on the derived origin — two different
 * properties (`https://example.com/` and `sc-domain:example.com`) can derive the
 * same origin, and they are still two distinct imports.
 */
async function listByOrganization(
  organizationId: string,
): Promise<GscConnection[]> {
  return db
    .select()
    .from(gscConnections)
    .where(eq(gscConnections.organizationId, organizationId));
}

async function deleteByProjectId(projectId: string): Promise<void> {
  await db
    .delete(gscConnections)
    .where(eq(gscConnections.projectId, projectId));
}

/** Whether this user is still the connector for any project's GSC property. */
async function existsForConnector(userId: string): Promise<boolean> {
  const rows = await db
    .select({ id: gscConnections.id })
    .from(gscConnections)
    .where(eq(gscConnections.connectedByUserId, userId))
    .limit(1);
  return rows.length > 0;
}

export const GscConnectionRepository = {
  getByProjectId,
  listByOrganization,
  upsert,
  deleteByProjectId,
  existsForConnector,
};
