/**
 * The history reads, against a real SQLite database.
 *
 * A keyword a full run set out to check but got no result for must read as
 * "not checked", never as a null position ("not found"): the two say opposite
 * things about the site, and a provider hiccup must not paint a ranking keyword
 * as lost. A recheck that finds the domain has to overwrite the run's miss.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { eq } from "drizzle-orm";
import { organization } from "@/db/better-auth-schema";
import {
  projects,
  rankCheckRuns,
  rankSnapshots,
  rankTrackingConfigs,
  rankTrackingKeywords,
} from "@/db/schema";

const { testDb } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));

// Dynamic on purpose: the repository resolves `db` at module scope, so the
// vi.mock above has to be installed before this module evaluates.
const { RankTrackingRepository } = await import("./RankTrackingRepository");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CONFIG_ID = "config-1";

async function seed(harness: FreeCheckTestDb) {
  await harness.db.insert(organization).values({
    id: "org1",
    name: "Org",
    slug: "org-1",
    createdAt: new Date(),
  });
  await harness.db.insert(projects).values({
    id: PROJECT_ID,
    organizationId: "org1",
    name: "Project",
  });
  await harness.db.insert(rankTrackingConfigs).values({
    id: CONFIG_ID,
    projectId: PROJECT_ID,
    domain: "example.com",
    serpDepth: 20,
    devices: "desktop",
  });
  await harness.db.insert(rankTrackingKeywords).values([
    {
      id: "kw-old",
      configId: CONFIG_ID,
      keyword: "seo tools",
      createdAt: "2026-10-01 00:00:00",
    },
    // Added after the first run started, so that run never covered it.
    {
      id: "kw-new",
      configId: CONFIG_ID,
      keyword: "audit",
      createdAt: "2026-10-05 00:00:00",
    },
  ]);
  await harness.db.insert(rankCheckRuns).values([
    {
      id: "run-1",
      configId: CONFIG_ID,
      projectId: PROJECT_ID,
      status: "completed",
      keywordsTotal: 1,
      startedAt: "2026-10-02 08:00:00",
    },
    {
      id: "run-2",
      configId: CONFIG_ID,
      projectId: PROJECT_ID,
      status: "completed",
      keywordsTotal: 2,
      startedAt: "2026-10-09 08:00:00",
    },
  ]);
  await harness.db.insert(rankSnapshots).values([
    {
      runId: "run-1",
      trackingKeywordId: "kw-old",
      keyword: "seo tools",
      device: "desktop",
      position: 9,
    },
    // run-2 found nothing for kw-old (a real miss) and got no result at all
    // for kw-new.
    {
      runId: "run-2",
      trackingKeywordId: "kw-old",
      keyword: "seo tools",
      device: "desktop",
      position: null,
    },
  ]);
}

describe("RankTrackingRepository — history reads", () => {
  let harness: FreeCheckTestDb;

  beforeEach(async () => {
    harness = await createFreeCheckTestDb();
    testDb.current = harness.db;
    await seed(harness);
  });

  afterEach(() => {
    harness.raw.close();
    testDb.current = null;
  });

  it("tells a missing result from a miss, and leaves untracked keywords blank", async () => {
    const cells = await RankTrackingRepository.getPositionMatrix(
      CONFIG_ID,
      "desktop",
      12,
    );
    const byKey = new Map(
      cells.map((cell) => [`${cell.runId}:${cell.trackingKeywordId}`, cell]),
    );

    expect(byKey.get("run-1:kw-old")).toMatchObject({
      position: 9,
      checked: true,
    });
    expect(byKey.get("run-2:kw-old")).toMatchObject({
      position: null,
      checked: true,
    });
    expect(byKey.get("run-2:kw-new")).toMatchObject({
      position: null,
      checked: false,
    });
    // run-1 started before kw-new existed: no cell, not "not checked".
    expect(byKey.has("run-1:kw-new")).toBe(false);
  });

  it("counts a run's missing results as not checked in the distribution", async () => {
    const trend = await RankTrackingRepository.getConfigTrend(
      CONFIG_ID,
      "desktop",
      730,
    );
    const run2 = trend.find((row) => row.runId === "run-2");
    expect(Number(run2?.keywordsTotal) - Number(run2?.total)).toBe(1);
  });

  it("never hands on the position of a suspect check", async () => {
    await harness.db
      .update(rankSnapshots)
      .set({ position: 3, suspect: true })
      .where(eq(rankSnapshots.runId, "run-2"));

    const cells = await RankTrackingRepository.getPositionMatrix(
      CONFIG_ID,
      "desktop",
      12,
    );
    expect(
      cells.find(
        (c) => c.runId === "run-2" && c.trackingKeywordId === "kw-old",
      ),
    ).toMatchObject({ position: null, checked: true, suspect: true });

    const history = await RankTrackingRepository.getKeywordHistory(
      CONFIG_ID,
      "kw-old",
      730,
    );
    expect(history.map((p) => [p.position, p.suspect])).toEqual(
      expect.arrayContaining([
        [9, false],
        [null, true],
      ]),
    );

    // The run stays on the distribution chart, with nothing counted as ranking.
    const trend = await RankTrackingRepository.getConfigTrend(
      CONFIG_ID,
      "desktop",
      730,
    );
    const run2 = trend.find((row) => row.runId === "run-2");
    expect(run2).toMatchObject({ total: 0, top3: 0, keywordsTotal: 2 });
  });

  it("lets a recheck replace a run's miss with the position it found", async () => {
    await RankTrackingRepository.replaceSnapshots([
      {
        runId: "run-2",
        trackingKeywordId: "kw-old",
        keyword: "seo tools",
        device: "desktop",
        position: 7,
        url: "https://example.com/tools",
        serpFeatures: null,
      },
    ]);

    const rows = await RankTrackingRepository.getSnapshotsForRun("run-2");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      position: 7,
      url: "https://example.com/tools",
    });
  });
});
