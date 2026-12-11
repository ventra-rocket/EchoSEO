/**
 * A project's Search Console connection reads Google through its connector's
 * own grant, so it must stop resolving once that member leaves the workspace.
 * Runs against a real SQLite database.
 */
import { beforeEach, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { GscConnectionRepository } from "./GscConnectionRepository";

const { testDb, hosted } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  hosted: { current: true },
}));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: async () => hosted.current,
}));

let harness: FreeCheckTestDb;

beforeEach(async () => {
  harness = await createFreeCheckTestDb();
  testDb.current = harness.db;
  hosted.current = true;
  // Only the two tables the query reads matter here; skip the FK chain.
  await harness.raw.execute("PRAGMA foreign_keys = OFF");
  await harness.raw.executeMultiple(`
    INSERT INTO member (id, organization_id, user_id, role, created_at)
      VALUES ('m1', 'org1', 'stays', 'owner', 0),
             ('m2', 'org2', 'left', 'owner', 0);
    INSERT INTO gsc_connections (id, project_id, organization_id, site_url, connected_by_user_id)
      VALUES ('g1', 'p1', 'org1', 'https://one.example/', 'stays'),
             ('g2', 'p2', 'org1', 'https://two.example/', 'left');
  `);
});

it("stops serving a connection once its connector has left the workspace", async () => {
  // 'left' still belongs to org2, but the connection belongs to org1.
  expect(await GscConnectionRepository.getByProjectId("p1")).toMatchObject({
    id: "g1",
  });
  expect(await GscConnectionRepository.getByProjectId("p2")).toBeNull();
});

it("keeps every connection in the modes that have no member rows", async () => {
  hosted.current = false;

  expect(await GscConnectionRepository.getByProjectId("p2")).toMatchObject({
    id: "g2",
  });
});
