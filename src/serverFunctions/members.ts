import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { invitation, member } from "@/db/better-auth-schema";
import { getAuthMode } from "@/lib/auth-mode";
import type { EnsuredUserContext } from "@/middleware/ensure-user/types";
import { transferWorkspaceOwnership } from "@/server/auth/ownership-transfer";
import {
  listTeamProjectScopes,
  projectScopeSchema,
  resolveProjectScope,
  setMemberProjectScope,
  stageInvitationProjectScope,
} from "@/server/auth/team-access";
import {
  canManageTarget,
  resolveWorkspaceRole,
} from "@/server/features/audit/authz/workspace-role";
import { ProjectService } from "@/server/features/projects/services/ProjectService";
import { AppError } from "@/server/lib/errors";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import { requireAuthenticatedContext } from "@/serverFunctions/middleware";

/** Hosted workspaces only (the others have no teammates); returns the role. */
async function requireHostedWorkspaceRole(context: EnsuredUserContext) {
  if (!(await isHostedServerAuthMode())) throw new AppError("FORBIDDEN");
  return resolveWorkspaceRole({
    userId: context.userId,
    organizationId: context.organizationId,
    authMode: "hosted",
  });
}

async function requireWorkspaceManager(context: EnsuredUserContext) {
  if (!canManageTarget(await requireHostedWorkspaceRole(context))) {
    throw new AppError("FORBIDDEN");
  }
}

/**
 * The active workspace's pending invitations, for owners and admins only.
 *
 * Replaces Better Auth's /organization/list-invitations, which auth-config
 * disables: that route hands every member, viewer included, the invitation ids
 * that accept each seat. Only the people who can invite need to see them.
 */
export const listWorkspaceInvitations = createServerFn({ method: "GET" })
  .middleware(requireAuthenticatedContext)
  .handler(async ({ context }) => {
    const role = await resolveWorkspaceRole({
      userId: context.userId,
      organizationId: context.organizationId,
      authMode: getAuthMode(env.AUTH_MODE),
    });
    if (!canManageTarget(role)) throw new AppError("FORBIDDEN");

    const rows = await db
      .select({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
      })
      .from(invitation)
      .where(
        and(
          eq(invitation.organizationId, context.organizationId),
          eq(invitation.status, "pending"),
        ),
      )
      .orderBy(desc(invitation.createdAt));

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role ?? "member",
      expiresAt: row.expiresAt.getTime(),
    }));
  });

/**
 * The workspace's projects plus every member's and pending invitation's project
 * scope (absent = every project), for owners and admins on the members page.
 */
export const getTeamProjectAccess = createServerFn({ method: "GET" })
  .middleware(requireAuthenticatedContext)
  .handler(async ({ context }) => {
    await requireWorkspaceManager(context);
    const [projects, scopes] = await Promise.all([
      ProjectService.listProjects(context),
      listTeamProjectScopes(context.organizationId),
    ]);
    return {
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        domain: project.domain,
      })),
      members: scopes.members,
      invitations: scopes.invitations,
    };
  });

const stageInvitationSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["admin", "editor", "viewer"]),
  projectIds: projectScopeSchema,
});

/**
 * Record which projects an invitation will open, before the client creates (or
 * re-sends) it through Better Auth. Staged first so a limited invitation is
 * never acceptable without its scope; null opens every project.
 */
export const stageInvitationProjectAccess = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .inputValidator((data: unknown) => stageInvitationSchema.parse(data))
  .handler(async ({ data, context }) => {
    await requireWorkspaceManager(context);
    await stageInvitationProjectScope({
      organizationId: context.organizationId,
      email: data.email,
      role: data.role,
      projectIds: await resolveProjectScope(
        context.organizationId,
        data.projectIds,
      ),
    });
    return { ok: true };
  });

const setMemberAccessSchema = z.object({
  memberId: z.string().min(1),
  projectIds: projectScopeSchema,
});

/** Limit an editor/viewer to picked projects, or reopen every project (null). */
export const setMemberProjectAccess = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .inputValidator((data: unknown) => setMemberAccessSchema.parse(data))
  .handler(async ({ data, context }) => {
    await requireWorkspaceManager(context);
    const [target] = await db
      .select({ userId: member.userId, role: member.role })
      .from(member)
      .where(
        and(
          eq(member.id, data.memberId),
          eq(member.organizationId, context.organizationId),
        ),
      )
      .limit(1);
    if (!target) throw new AppError("NOT_FOUND");
    // Narrowing your own access would lock you out of the page you're using.
    if (target.userId === context.userId) throw new AppError("FORBIDDEN");
    await setMemberProjectScope({
      organizationId: context.organizationId,
      userId: target.userId,
      role: target.role,
      projectIds: await resolveProjectScope(
        context.organizationId,
        data.projectIds,
      ),
    });
    return { ok: true };
  });

/**
 * Owner-only: make another member the owner and step down to admin, in one
 * transaction. Better Auth's update-member-role can't swap two roles atomically.
 */
export const transferOwnership = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .inputValidator((data: unknown) =>
    z.object({ memberId: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    if ((await requireHostedWorkspaceRole(context)) !== "owner") {
      throw new AppError("FORBIDDEN");
    }
    await transferWorkspaceOwnership({
      organizationId: context.organizationId,
      ownerUserId: context.userId,
      newOwnerMemberId: data.memberId,
    });
    return { ok: true };
  });
