/**
 * Project scopes for teammates against a real SQLite database: the access filter
 * every project read goes through (ProjectRepository), the invitation → member
 * hand-off, the write-side validation, and the ownership transfer that clears a
 * new owner's scope.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { identity, sortBy } from "remeda";
import { eq, sql } from "drizzle-orm";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import {
  invitation,
  member,
  organization,
  user,
} from "@/db/better-auth-schema";
import { projects } from "@/db/app.schema";
import {
  invitationProjectScopes,
  memberProjectScopes,
} from "@/db/team-access.schema";

const { testDb } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
}));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));

const { ProjectRepository } =
  await import("@/server/features/projects/repositories/ProjectRepository");
const teamAccess = await import("./team-access");
const { transferWorkspaceOwnership } = await import("./ownership-transfer");

const ORG = "org1";
const OTHER_ORG = "org2";
const OWNER = "owner1";
const TEAMMATE = "mate1";
const MATE = { organizationId: ORG, userId: TEAMMATE };

let harness: FreeCheckTestDb;

async function seedUser(id: string) {
  await harness.db.insert(user).values({
    id,
    name: id,
    email: `${id}@example.com`,
    updatedAt: new Date(),
  });
}

async function seedMember(id: string, userId: string, role: string) {
  await harness.db
    .insert(member)
    .values({ id, organizationId: ORG, userId, role, createdAt: new Date() });
}

async function scopeOf(userId: string) {
  return teamAccess.getMemberProjectScope(ORG, userId);
}

beforeEach(async () => {
  harness = await createFreeCheckTestDb();
  testDb.current = harness.db;
  for (const id of [ORG, OTHER_ORG]) {
    await harness.db
      .insert(organization)
      .values({ id, name: id, slug: id, createdAt: new Date() });
  }
  await seedUser(OWNER);
  await seedUser(TEAMMATE);
  await seedMember("m-owner", OWNER, "owner");
  await seedMember("m-mate", TEAMMATE, "editor");
  await harness.db.insert(projects).values([
    { id: "pA", organizationId: ORG, name: "A", domain: "a.test" },
    { id: "pB", organizationId: ORG, name: "B", domain: "b.test" },
    { id: "pX", organizationId: OTHER_ORG, name: "X", domain: "x.test" },
  ]);
});

describe("project access filter", () => {
  it("opens every project of the organization to an unscoped teammate, and none elsewhere", async () => {
    const listed = await ProjectRepository.listProjects(MATE);
    expect(
      sortBy(
        listed.map((p) => p.id),
        identity(),
      ),
    ).toEqual(["pA", "pB"]);
    expect(await ProjectRepository.getAccessibleProject("pB", MATE)).not.toBe(
      null,
    );
    expect(await ProjectRepository.getAccessibleProject("pX", MATE)).toBe(null);
  });

  it("limits a scoped teammate to the picked projects on every read path", async () => {
    await teamAccess.setMemberProjectScope({
      ...MATE,
      role: "editor",
      projectIds: ["pA"],
    });

    expect(
      (await ProjectRepository.listProjects(MATE)).map((p) => p.id),
    ).toEqual(["pA"]);
    expect((await ProjectRepository.getAccessibleProject("pA", MATE))?.id).toBe(
      "pA",
    );
    expect(await ProjectRepository.getAccessibleProject("pB", MATE)).toBe(null);
    expect(await teamAccess.isProjectInScope(MATE, "pB")).toBe(false);
    expect(await teamAccess.isLimitedToPickedProjects(MATE)).toBe(true);
    // The owner beside them is untouched.
    expect(
      await ProjectRepository.getAccessibleProject("pB", {
        organizationId: ORG,
        userId: OWNER,
      }),
    ).not.toBe(null);
  });

  it("fails closed when every picked project is gone", async () => {
    await harness.db.insert(memberProjectScopes).values({
      ...MATE,
      projectIds: [],
    });

    expect(await ProjectRepository.listProjects(MATE)).toEqual([]);
    expect(await ProjectRepository.getAccessibleProject("pA", MATE)).toBe(null);
  });

  it("hides an archived project even when it is picked", async () => {
    await teamAccess.setMemberProjectScope({
      ...MATE,
      role: "viewer",
      projectIds: ["pA"],
    });
    await harness.db
      .update(projects)
      .set({ archivedAt: sql`(current_timestamp)` })
      .where(eq(projects.id, "pA"));

    expect(await ProjectRepository.getAccessibleProject("pA", MATE)).toBe(null);
  });
});

describe("writing scopes", () => {
  it("refuses picks from another organization", async () => {
    await expect(
      teamAccess.resolveProjectScope(ORG, ["pA", "pX"]),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      teamAccess.resolveProjectScope(ORG, ["pA", "pA"]),
    ).resolves.toEqual(["pA"]);
  });

  it("never limits an owner or admin", async () => {
    await expect(
      teamAccess.setMemberProjectScope({
        organizationId: ORG,
        userId: OWNER,
        role: "admin",
        projectIds: ["pA"],
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(await scopeOf(OWNER)).toBe(null);
  });
});

describe("scope beside an owner/admin membership", () => {
  it("is ignored once the teammate is an admin, even if the row lands after the promotion", async () => {
    // A promotion racing a scope write: role already admin, stale row present.
    await harness.db
      .update(member)
      .set({ role: "admin" })
      .where(eq(member.id, "m-mate"));
    await harness.db
      .insert(memberProjectScopes)
      .values({ ...MATE, projectIds: ["pA"] });

    expect((await ProjectRepository.getAccessibleProject("pB", MATE))?.id).toBe(
      "pB",
    );
    expect(await ProjectRepository.listProjects(MATE)).toHaveLength(2);
    expect(await teamAccess.isLimitedToPickedProjects(MATE)).toBe(false);
    expect(await teamAccess.isProjectInScope(MATE, "pB")).toBe(true);
  });

  it("still limits a teammate whose member row is gone", async () => {
    await harness.db
      .insert(memberProjectScopes)
      .values({ ...MATE, projectIds: ["pA"] });
    await harness.db.delete(member).where(eq(member.id, "m-mate"));

    expect(await ProjectRepository.getAccessibleProject("pB", MATE)).toBe(null);
    expect(await teamAccess.isLimitedToPickedProjects(MATE)).toBe(true);
  });
});

describe("staging an invitation's scope", () => {
  async function seedPendingInvitation(email: string, expiresInMs: number) {
    await harness.db.insert(invitation).values({
      id: `inv-${email}`,
      organizationId: ORG,
      email,
      role: "viewer",
      status: "pending",
      expiresAt: new Date(Date.now() + expiresInMs),
      inviterId: OWNER,
    });
  }

  it("refuses while a live invitation is pending and leaves its scope untouched", async () => {
    await teamAccess.stageInvitationProjectScope({
      organizationId: ORG,
      email: "x@example.com",
      role: "viewer",
      projectIds: ["pA"],
    });
    await seedPendingInvitation("x@example.com", 60_000);

    for (const projectIds of [null, ["pB"]]) {
      await expect(
        teamAccess.stageInvitationProjectScope({
          organizationId: ORG,
          email: "X@Example.com",
          role: "editor",
          projectIds,
        }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    }
    const rows = await harness.db.select().from(invitationProjectScopes);
    expect(rows.map((row) => row.projectIds)).toEqual([["pA"]]);
  });

  it("restages once the pending invitation has expired", async () => {
    await seedPendingInvitation("x@example.com", -60_000);

    await teamAccess.stageInvitationProjectScope({
      organizationId: ORG,
      email: "x@example.com",
      role: "viewer",
      projectIds: ["pB"],
    });

    const rows = await harness.db.select().from(invitationProjectScopes);
    expect(rows.map((row) => row.projectIds)).toEqual([["pB"]]);
  });
});

describe("invitation acceptance", () => {
  it("copies the staged scope onto the accepting user, matching email case-insensitively", async () => {
    await teamAccess.stageInvitationProjectScope({
      organizationId: ORG,
      email: "New@Example.com",
      role: "viewer",
      projectIds: ["pB"],
    });
    await seedUser("new1");

    await teamAccess.applyInvitationProjectScope({
      organizationId: ORG,
      email: "new@example.com",
      userId: "new1",
      role: "viewer",
    });

    expect(await scopeOf("new1")).toEqual(["pB"]);
  });

  it("opens every project for an admin invitation or one with nothing staged", async () => {
    await harness.db.insert(memberProjectScopes).values({
      ...MATE,
      projectIds: ["pA"],
    });
    await teamAccess.applyInvitationProjectScope({
      organizationId: ORG,
      email: `${TEAMMATE}@example.com`,
      userId: TEAMMATE,
      role: "editor",
    });
    expect(await scopeOf(TEAMMATE)).toBe(null);

    await harness.db.insert(invitationProjectScopes).values({
      organizationId: ORG,
      email: `${OWNER}@example.com`,
      projectIds: ["pA"],
    });
    await teamAccess.applyInvitationProjectScope({
      organizationId: ORG,
      email: `${OWNER}@example.com`,
      userId: OWNER,
      role: "admin",
    });
    expect(await scopeOf(OWNER)).toBe(null);
  });
});

describe("transferWorkspaceOwnership", () => {
  it("swaps the roles and drops the new owner's project scope", async () => {
    await teamAccess.setMemberProjectScope({
      ...MATE,
      role: "editor",
      projectIds: ["pA"],
    });

    await transferWorkspaceOwnership({
      organizationId: ORG,
      ownerUserId: OWNER,
      newOwnerMemberId: "m-mate",
    });

    const roles = await harness.db
      .select({ id: member.id, role: member.role })
      .from(member);
    expect(Object.fromEntries(roles.map((r) => [r.id, r.role]))).toEqual({
      "m-owner": "admin",
      "m-mate": "owner",
    });
    expect(await scopeOf(TEAMMATE)).toBe(null);
  });

  it("changes nothing when the caller is not the owner", async () => {
    await harness.db
      .update(member)
      .set({ role: "admin" })
      .where(eq(member.id, "m-owner"));
    await teamAccess.setMemberProjectScope({
      ...MATE,
      role: "editor",
      projectIds: ["pA"],
    });

    await expect(
      transferWorkspaceOwnership({
        organizationId: ORG,
        ownerUserId: OWNER,
        newOwnerMemberId: "m-mate",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await scopeOf(TEAMMATE)).toEqual(["pA"]);
  });
});
