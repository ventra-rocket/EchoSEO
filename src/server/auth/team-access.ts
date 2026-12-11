/**
 * Which projects a workspace teammate may open (hosted mode).
 *
 * Owners and admins always open every project. An editor or viewer opens every
 * project too, unless an owner/admin picked specific projects for them — then a
 * `member_project_scopes` row lists the only projects they may open. The project
 * access check itself lives in ProjectRepository (`visibleTo`), so every project
 * read and write goes through one filter; this module writes the scopes and
 * keeps them consistent with Better Auth's membership changes.
 */
import { and, eq, gt, inArray, isNull, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  invitation,
  invitationProjectScopes,
  member,
  memberProjectScopes,
  projects,
} from "@/db/schema";
import { AppError } from "@/server/lib/errors";

/** Picked project ids, or null for every project in the organization. */
export const projectScopeSchema = z
  .array(z.string().min(1))
  .min(1)
  .max(500)
  .nullable();

type ProjectScope = z.infer<typeof projectScopeSchema>;

/** Owners and admins manage the workspace, so a project scope never applies. */
export function roleOpensEveryProject(role: string | null | undefined) {
  return (role ?? "")
    .split(",")
    .map((part) => part.trim())
    .some((part) => part === "owner" || part === "admin");
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/**
 * The member's picked projects, or null when they open every project. A scope
 * row left beside an owner/admin membership (e.g. a promotion racing a scope
 * write) is ignored, matching ProjectRepository's `visibleTo`.
 */
export async function getMemberProjectScope(
  organizationId: string,
  userId: string,
): Promise<string[] | null> {
  const [row] = await db
    .select({
      projectIds: memberProjectScopes.projectIds,
      role: member.role,
    })
    .from(memberProjectScopes)
    .leftJoin(
      member,
      and(
        eq(member.organizationId, memberProjectScopes.organizationId),
        eq(member.userId, memberProjectScopes.userId),
      ),
    )
    .where(
      and(
        eq(memberProjectScopes.organizationId, organizationId),
        eq(memberProjectScopes.userId, userId),
      ),
    )
    .limit(1);
  if (!row || roleOpensEveryProject(row.role)) return null;
  return row.projectIds;
}

/** True when the caller is limited to picked projects in this organization. */
export async function isLimitedToPickedProjects(access: {
  organizationId: string;
  userId: string;
}) {
  return (
    (await getMemberProjectScope(access.organizationId, access.userId)) !== null
  );
}

/**
 * Whether a project id is inside the caller's scope. For resources addressed by
 * their own id (an export job, a screenshot) whose organization was already
 * matched: a limited teammate must not reach another project's artifacts.
 */
export async function isProjectInScope(
  access: { organizationId: string; userId: string },
  projectId: string,
) {
  const scope = await getMemberProjectScope(
    access.organizationId,
    access.userId,
  );
  return scope === null || scope.includes(projectId);
}

/**
 * Dedupes the picks and requires each to be a live project of the organization,
 * so a scope can never name another organization's project.
 */
export async function resolveProjectScope(
  organizationId: string,
  scope: ProjectScope,
): Promise<string[] | null> {
  if (scope === null) return null;
  const picked = [...new Set(scope)];
  const found = await db
    .select({ id: projects.id })
    .from(projects)
    .where(
      and(
        eq(projects.organizationId, organizationId),
        isNull(projects.archivedAt),
        inArray(projects.id, picked),
      ),
    );
  if (found.length !== picked.length) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Pick projects from this workspace.",
    );
  }
  return picked;
}

async function writeMemberScope(
  organizationId: string,
  userId: string,
  projectIds: string[] | null,
) {
  if (projectIds === null) {
    await db
      .delete(memberProjectScopes)
      .where(
        and(
          eq(memberProjectScopes.organizationId, organizationId),
          eq(memberProjectScopes.userId, userId),
        ),
      );
    return;
  }
  const updatedAt = new Date().toISOString();
  await db
    .insert(memberProjectScopes)
    .values({ organizationId, userId, projectIds, updatedAt })
    .onConflictDoUpdate({
      target: [memberProjectScopes.organizationId, memberProjectScopes.userId],
      set: { projectIds, updatedAt },
    });
}

/** Set (or clear, with null) the projects an existing member may open. */
export async function setMemberProjectScope(input: {
  organizationId: string;
  userId: string;
  role: string;
  projectIds: string[] | null;
}) {
  if (input.projectIds !== null && roleOpensEveryProject(input.role)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Owners and admins always open every project.",
    );
  }
  await writeMemberScope(input.organizationId, input.userId, input.projectIds);
}

/**
 * Stage the scope a new invitation grants. Runs before the invitation is
 * created, so a limited invitation is never acceptable without its scope.
 *
 * Refused while the address already has a live pending invitation: Better Auth
 * would refuse the duplicate anyway, and restaging first would silently rewrite
 * the pending invitation's scope (e.g. a stale tab inviting with "all projects"
 * would open every project for an invitation that was limited). The writes also
 * carry the same condition, so a pending invitation created between the check
 * and the write still keeps its scope.
 */
export async function stageInvitationProjectScope(input: {
  organizationId: string;
  email: string;
  role: string;
  projectIds: string[] | null;
}) {
  const email = normalizeEmail(input.email);
  if (input.projectIds !== null && roleOpensEveryProject(input.role)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Owners and admins always open every project.",
    );
  }
  const pendingInvitation = () =>
    db
      .select({ id: invitation.id })
      .from(invitation)
      .where(
        and(
          eq(invitation.organizationId, input.organizationId),
          sql`lower(${invitation.email}) = ${email}`,
          eq(invitation.status, "pending"),
          gt(invitation.expiresAt, new Date()),
        ),
      );
  const [pending] = await pendingInvitation().limit(1);
  if (pending) {
    throw new AppError(
      "CONFLICT",
      "This address already has a pending invitation. Cancel it first.",
    );
  }
  if (input.projectIds === null) {
    await db
      .delete(invitationProjectScopes)
      .where(
        and(
          eq(invitationProjectScopes.organizationId, input.organizationId),
          eq(invitationProjectScopes.email, email),
          notExists(pendingInvitation()),
        ),
      );
    return;
  }
  const updatedAt = new Date().toISOString();
  await db
    .insert(invitationProjectScopes)
    .values({
      organizationId: input.organizationId,
      email,
      projectIds: input.projectIds,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: [
        invitationProjectScopes.organizationId,
        invitationProjectScopes.email,
      ],
      set: { projectIds: input.projectIds, updatedAt },
      setWhere: notExists(pendingInvitation()),
    });
}

/**
 * Copy an invitation's staged scope onto the accepting user. Runs in Better
 * Auth's beforeAcceptInvitation hook — before the member row exists — so a
 * failure here aborts the acceptance instead of leaving an unscoped member.
 * An invitation without a staged scope (or for an admin) opens every project.
 */
export async function applyInvitationProjectScope(input: {
  organizationId: string;
  email: string;
  userId: string;
  role: string | null | undefined;
}) {
  let projectIds: string[] | null = null;
  if (!roleOpensEveryProject(input.role)) {
    const [staged] = await db
      .select({ projectIds: invitationProjectScopes.projectIds })
      .from(invitationProjectScopes)
      .where(
        and(
          eq(invitationProjectScopes.organizationId, input.organizationId),
          eq(invitationProjectScopes.email, normalizeEmail(input.email)),
        ),
      )
      .limit(1);
    projectIds = staged?.projectIds ?? null;
  }
  await writeMemberScope(input.organizationId, input.userId, projectIds);
}

/** Drop a consumed or obsolete staged invitation scope. */
export async function clearInvitationProjectScope(
  organizationId: string,
  email: string,
) {
  await db
    .delete(invitationProjectScopes)
    .where(
      and(
        eq(invitationProjectScopes.organizationId, organizationId),
        eq(invitationProjectScopes.email, normalizeEmail(email)),
      ),
    );
}

/** Clear a member's scope, e.g. after they become an admin or leave. */
export async function clearMemberProjectScope(
  organizationId: string,
  userId: string,
) {
  await writeMemberScope(organizationId, userId, null);
}

/** Every scope in the organization, for the members page. */
export async function listTeamProjectScopes(organizationId: string) {
  const [members, invitations] = await Promise.all([
    db
      .select({
        userId: memberProjectScopes.userId,
        projectIds: memberProjectScopes.projectIds,
      })
      .from(memberProjectScopes)
      .where(eq(memberProjectScopes.organizationId, organizationId)),
    db
      .select({
        email: invitationProjectScopes.email,
        projectIds: invitationProjectScopes.projectIds,
      })
      .from(invitationProjectScopes)
      .where(eq(invitationProjectScopes.organizationId, organizationId)),
  ]);
  return { members, invitations };
}
