/** Tasks against a real SQLite database, and results against a fake Google. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import { projects } from "@/db/schema";

const { testDb, getPerformance } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  getPerformance: vi.fn(),
}));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscService: { getPerformance },
}));

const { SearchTaskService } = await import("./SearchTaskService");

let database: FreeCheckTestDb;
const PAIR = { pageUrl: "https://a.vn/giay", query: "giày" };

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date("2026-12-24T10:00:00Z"), toFake: ["Date"] });
  database = await createFreeCheckTestDb();
  testDb.current = database.db;
  await database.db.insert(organization).values({
    id: "org",
    name: "Org",
    slug: "org",
    createdAt: new Date(),
  });
  await database.db
    .insert(projects)
    .values(
      ["mine", "other"].map((id) => ({ id, name: id, organizationId: "org" })),
    );
});
afterEach(() => {
  vi.useRealTimers();
  getPerformance.mockReset();
  database.raw.close();
});

it("keeps one task per page and query, and each project to its own", async () => {
  const id = await SearchTaskService.add({ projectId: "mine", ...PAIR });
  expect(await SearchTaskService.add({ projectId: "mine", ...PAIR })).toBe(id);
  expect(await SearchTaskService.list("mine")).toHaveLength(1);

  await expect(SearchTaskService.get("other", id)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  await expect(
    SearchTaskService.update("other", id, { note: "x" }),
  ).rejects.toMatchObject({ code: "NOT_FOUND" });
  await SearchTaskService.remove("other", id);
  expect(await SearchTaskService.list("mine")).toHaveLength(1);
});

it("saves the note and the date apart, and refuses a future date", async () => {
  const id = await SearchTaskService.add({ projectId: "mine", ...PAIR });
  await SearchTaskService.update("mine", id, { changedOn: "2026-12-01" });
  await SearchTaskService.update("mine", id, { note: "new title" });
  expect(await SearchTaskService.get("mine", id)).toMatchObject({
    changedOn: "2026-12-01",
    note: "new title",
  });
  // It can already be tomorrow where the user is.
  await SearchTaskService.update("mine", id, { changedOn: "2026-12-25" });
  await expect(
    SearchTaskService.update("mine", id, { changedOn: "2026-12-26" }),
  ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("asks Google only when there is something to compare", async () => {
  const id = await SearchTaskService.add({ projectId: "mine", ...PAIR });
  const resultFor = async (changedOn: string | null) => {
    await SearchTaskService.update("mine", id, { changedOn });
    return SearchTaskService.readResult("mine", id);
  };
  expect(await resultFor(null)).toBeNull();
  expect(await resultFor("2026-12-20")).toEqual({
    state: "waiting",
    readyOn: "2026-12-30",
  });
  // Google no longer has the weeks before it.
  expect(await resultFor("2025-09-01")).toEqual({ state: "expired" });
  expect(getPerformance).not.toHaveBeenCalled();
});

it("measures the query, the page and the rest of the site", async () => {
  getPerformance.mockImplementation(
    ({ filters, startDate }: { filters: unknown[]; startDate: string }) => {
      const clicks = [500, 50, 5][filters.length] ?? 0;
      const after = startDate > "2026-12-01";
      return Promise.resolve({
        rows: [
          {
            keys: [startDate],
            clicks: after && filters.length > 0 ? clicks * 2 : clicks,
            impressions: 1000,
            ctr: 0,
            position: after ? 4 : 9,
          },
        ],
      });
    },
  );
  const id = await SearchTaskService.add({ projectId: "mine", ...PAIR });
  await SearchTaskService.update("mine", id, { changedOn: "2026-12-01" });
  expect(await SearchTaskService.readResult("mine", id)).toMatchObject({
    state: "ready",
    days: 14,
    query: { before: { clicks: 5, position: 9 }, after: { clicks: 10 } },
    page: { before: { clicks: 50 }, after: { clicks: 100 } },
    restOfSite: { before: 450, after: 400 },
    verdict: "better",
  });
});
