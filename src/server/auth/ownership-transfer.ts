import { and, eq, exists, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/db";
import { member, memberProjectScopes } from "@/db/schema";
import { AppError } from "@/server/lib/errors";

/**
 * Hand the workspace to another existing member: they become an owner and the
 * caller stays on as an admin. Projects and data are keyed by organization, so
 * nothing else moves.
 *
 * One D1 batch (a single transaction). Each statement re-checks the other
 * member row, so a concurrent removal or role change turns the transfer into a
 * no-op instead of leaving the workspace with no owner. The new owner's project
 * scope is dropped only once they really are an owner — owners open every
 * project, and dropping it on a no-op would widen a limited teammate's access.
 */
export async function transferWorkspaceOwnership(input: {
  organizationId: string;
  ownerUserId: string;
  newOwnerMemberId: string;
}) {
  const [target] = await db
    .select({ userId: member.userId, role: member.role })
    .from(member)
    .where(
      and(
        eq(member.id, input.newOwnerMemberId),
        eq(member.organizationId, input.organizationId),
      ),
    )
    .limit(1);
  if (!target) throw new AppError("NOT_FOUND");
  if (target.userId === input.ownerUserId) {
    throw new AppError("VALIDATION_ERROR", "You already own this workspace.");
  }
  if (target.role === "owner") {
    throw new AppError("VALIDATION_ERROR", "They already own this workspace.");
  }

  const currentOwner = alias(member, "current_owner");
  const newOwner = alias(member, "new_owner");
  const newOwnerIsOwner = exists(
    db
      .select({ id: newOwner.id })
      .from(newOwner)
      .where(
        and(
          eq(newOwner.id, input.newOwnerMemberId),
          eq(newOwner.organizationId, input.organizationId),
          ne(newOwner.userId, input.ownerUserId),
          eq(newOwner.role, "owner"),
        ),
      ),
  );

  await db.batch([
    db
      .update(member)
      .set({ role: "owner" })
      .where(
        and(
          eq(member.id, input.newOwnerMemberId),
          eq(member.organizationId, input.organizationId),
          exists(
            db
              .select({ id: currentOwner.id })
              .from(currentOwner)
              .where(
                and(
                  eq(currentOwner.organizationId, input.organizationId),
                  eq(currentOwner.userId, input.ownerUserId),
                  eq(currentOwner.role, "owner"),
                ),
              ),
          ),
        ),
      ),
    db
      .update(member)
      .set({ role: "admin" })
      .where(
        and(
          eq(member.organizationId, input.organizationId),
          eq(member.userId, input.ownerUserId),
          eq(member.role, "owner"),
          newOwnerIsOwner,
        ),
      ),
    db
      .delete(memberProjectScopes)
      .where(
        and(
          eq(memberProjectScopes.organizationId, input.organizationId),
          eq(memberProjectScopes.userId, target.userId),
          newOwnerIsOwner,
        ),
      ),
  ]);

  const [after] = await db
    .select({ role: member.role })
    .from(member)
    .where(eq(member.id, input.newOwnerMemberId))
    .limit(1);
  if (after?.role !== "owner") throw new AppError("CONFLICT");
}
