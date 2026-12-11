import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import { projects } from "@/db/app.schema";
import { audits, auditPages } from "@/db/audit.schema";
import { getAuditPagesSchema } from "@/types/schemas/audit";

const { testDb } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
}));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));

const { listAuditResultPages } = await import("./audit-results-queries");

let harness: FreeCheckTestDb;

async function seedPage(input: {
  id: string;
  url: string;
  statusCode: number | null;
  wordCount?: number;
  imagesMissingAlt?: number;
  title?: string;
}) {
  await harness.db.insert(auditPages).values({
    id: input.id,
    auditId: "audit1",
    url: input.url,
    statusCode: input.statusCode,
    wordCount: input.wordCount ?? 0,
    imagesMissingAlt: input.imagesMissingAlt ?? 0,
    title: input.title ?? null,
  });
}

describe("audit results page queries", () => {
  beforeEach(async () => {
    harness = await createFreeCheckTestDb();
    testDb.current = harness.db;
    await harness.db.insert(organization).values({
      id: "org1",
      name: "Org",
      slug: "org-1",
      createdAt: new Date(),
    });
    await harness.db.insert(projects).values({
      id: "proj1",
      organizationId: "org1",
      name: "Project",
    });
    await harness.db.insert(audits).values({
      id: "audit1",
      projectId: "proj1",
      startedByUserId: "u1",
      startUrl: "https://example.com/",
      status: "completed",
    });
    await seedPage({
      id: "ok",
      url: "https://example.com/ok",
      statusCode: 200,
      wordCount: 30,
      imagesMissingAlt: 1,
    });
    await seedPage({
      id: "redirect",
      url: "https://example.com/redirect",
      statusCode: 301,
      wordCount: 2,
    });
    await seedPage({
      id: "throttled",
      url: "https://example.com/slow",
      statusCode: 429,
      wordCount: 20,
    });
    await seedPage({
      id: "missing",
      url: "https://example.com/missing",
      statusCode: null,
    });
    await seedPage({
      id: "error",
      url: "https://example.com/error",
      statusCode: 404,
    });
  });

  it("validates bounded page requests and returns only matching sorted rows", async () => {
    expect(() =>
      getAuditPagesSchema.parse({
        projectId: "proj1",
        auditId: "audit1",
        page: 1,
        pageSize: 1_001,
      }),
    ).toThrow();

    const result = await listAuditResultPages("audit1", {
      page: 1,
      pageSize: 1,
      sort: "url",
      order: "asc",
      status: "throttled",
      query: "slow",
      minWords: undefined,
      maxWords: undefined,
      minResponseMs: undefined,
      maxResponseMs: undefined,
      missingAlt: "all",
    });
    expect(result).toEqual({
      rows: [expect.objectContaining({ id: "throttled" })],
      totalCount: 1,
    });
  });

  it("keeps distinct status classes and applies pagination in SQL", async () => {
    const result = await listAuditResultPages("audit1", {
      page: 2,
      pageSize: 1,
      sort: "url",
      order: "asc",
      status: "error",
      query: undefined,
      minWords: undefined,
      maxWords: undefined,
      minResponseMs: undefined,
      maxResponseMs: undefined,
      missingAlt: "all",
    });
    expect(result.totalCount).toBe(1);
    expect(result.rows).toHaveLength(0);

    const missing = await listAuditResultPages("audit1", {
      page: 1,
      pageSize: 10,
      sort: "url",
      order: "asc",
      status: "missing",
      query: undefined,
      minWords: undefined,
      maxWords: undefined,
      minResponseMs: undefined,
      maxResponseMs: undefined,
      missingAlt: "all",
    });
    expect(missing.rows.map((row) => row.id)).toEqual(["missing"]);
  });

  it("matches a Vietnamese title as typed and ASCII text in any case", async () => {
    await seedPage({
      id: "dalat",
      url: "https://example.com/tour",
      statusCode: 200,
      title: "Tour Đà Lạt 3 ngày",
    });
    const search = (query: string) =>
      listAuditResultPages("audit1", {
        page: 1,
        pageSize: 10,
        sort: "url",
        order: "asc",
        status: "all",
        query,
        minWords: undefined,
        maxWords: undefined,
        minResponseMs: undefined,
        maxResponseMs: undefined,
        missingAlt: "all",
      });

    expect((await search("Đà Lạt")).rows.map((row) => row.id)).toEqual([
      "dalat",
    ]);
    expect((await search("TOUR Đà")).rows.map((row) => row.id)).toEqual([
      "dalat",
    ]);
  });
});
