import {
  and,
  count,
  desc,
  eq,
  isNotNull,
  isNull,
  notExists,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import { member, memberProjectScopes, projects } from "@/db/schema";
import { AppError } from "@/server/lib/errors";

/** Who is asking for a project: the caller's organization and user. */
export type ProjectAccess = { organizationId: string; userId: string };

/**
 * The canonical project-visibility filter. A teammate limited to picked projects
 * (a `member_project_scopes` row for this organization and user) sees only the
 * projects that row lists; everyone else — owners, admins, unscoped teammates,
 * and the delegated single-user modes, which have no scope rows — sees every
 * project of the organization. Correlated on the project row, so it adds one
 * primary-key probe per query rather than an extra round trip.
 *
 * A scope row beside an owner/admin membership is ignored, so a promotion that
 * races a scope write can never leave a limited admin. Anything else (a
 * removed or non-admin member) stays limited: the exception only widens access
 * for a live owner/admin row. Roles may be comma-joined, as Better Auth allows.
 */
function visibleTo(userId: string) {
  return notExists(
    db
      .select({ userId: memberProjectScopes.userId })
      .from(memberProjectScopes)
      .where(
        and(
          eq(memberProjectScopes.organizationId, projects.organizationId),
          eq(memberProjectScopes.userId, userId),
          sql`not exists (select 1 from json_each(${memberProjectScopes.projectIds}) where json_each.value = ${projects.id})`,
          notExists(
            db
              .select({ id: member.id })
              .from(member)
              .where(
                and(
                  eq(member.organizationId, memberProjectScopes.organizationId),
                  eq(member.userId, memberProjectScopes.userId),
                  sql`(',' || replace(${member.role}, ' ', '') || ',' like '%,owner,%' or ',' || replace(${member.role}, ' ', '') || ',' like '%,admin,%')`,
                ),
              ),
          ),
        ),
      ),
  );
}

async function listProjects(access: ProjectAccess) {
  return db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.organizationId, access.organizationId),
        isNull(projects.archivedAt),
        visibleTo(access.userId),
      ),
    )
    .orderBy(desc(projects.createdAt), desc(projects.id));
}

async function countProjects(organizationId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(projects)
    .where(
      and(
        eq(projects.organizationId, organizationId),
        isNull(projects.archivedAt),
      ),
    );
  return row?.value ?? 0;
}

// The canonical project-access check: the live project, if this caller's
// organization owns it and their project scope (if any) includes it.
async function getAccessibleProject(projectId: string, access: ProjectAccess) {
  const [project] = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.organizationId, access.organizationId),
        isNull(projects.archivedAt),
        visibleTo(access.userId),
      ),
    )
    .limit(1);
  return project ?? null;
}

// Look up a project by id alone (no org scoping). Only for trusted server
// contexts that have already authorized access another way — e.g. the
// onboarding chat Durable Object, whose connections are authorized in the
// Worker before they reach the DO, and which derives its org from the project.
async function getProjectById(projectId: string) {
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), isNull(projects.archivedAt)))
    .limit(1);
  return project ?? null;
}

async function createProject(
  organizationId: string,
  name: string,
  domain?: string,
) {
  const id = crypto.randomUUID();
  const [row] = await db
    .insert(projects)
    .values({ id, organizationId, name, domain })
    .returning();
  return row;
}

async function updateProject(
  projectId: string,
  organizationId: string,
  input: { name: string; domain?: string },
) {
  const [row] = await db
    .update(projects)
    .set({ name: input.name, domain: input.domain ?? null })
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.organizationId, organizationId),
      ),
    )
    .returning();

  if (!row) {
    throw new AppError("NOT_FOUND");
  }

  return row;
}

async function tryCreateDefaultProject(organizationId: string) {
  const id = crypto.randomUUID();
  const inserted = await db
    .insert(projects)
    .values({
      id,
      organizationId,
      name: "Default",
      domain: null,
    })
    .onConflictDoNothing()
    .returning({ id: projects.id });
  return inserted.length > 0 ? id : null;
}

async function listArchivedProjects(organizationId: string) {
  return db.query.projects.findMany({
    where: and(
      eq(projects.organizationId, organizationId),
      isNotNull(projects.archivedAt),
    ),
    orderBy: [desc(projects.archivedAt), desc(projects.id)],
  });
}

async function restoreProject(projectId: string, organizationId: string) {
  const [row] = await db
    .update(projects)
    .set({ archivedAt: null })
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.organizationId, organizationId),
        isNotNull(projects.archivedAt),
      ),
    )
    .returning({ id: projects.id });

  if (!row) {
    throw new AppError("NOT_FOUND");
  }
}

async function archiveProject(projectId: string, organizationId: string) {
  const [row] = await db
    .update(projects)
    .set({ archivedAt: sql`(current_timestamp)` })
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.organizationId, organizationId),
        isNull(projects.archivedAt),
      ),
    )
    .returning({ id: projects.id });

  if (!row) {
    throw new AppError("NOT_FOUND");
  }
}

export const ProjectRepository = {
  listProjects,
  listArchivedProjects,
  countProjects,
  getAccessibleProject,
  getProjectById,
  createProject,
  updateProject,
  tryCreateDefaultProject,
  archiveProject,
  restoreProject,
} as const;
