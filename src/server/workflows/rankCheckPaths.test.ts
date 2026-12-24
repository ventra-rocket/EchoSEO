/**
 * The second read of doubtful rank results, against a real SQLite database.
 *
 * Google answers part of automated searches with a page holding the wrong
 * websites. Storing that as a lost ranking is the bug; reading it again more
 * than once would spend the user's money on it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import { projects, rankCheckRuns, rankTrackingConfigs } from "@/db/schema";
import type { RankCheckResult } from "@/server/lib/dataforseo";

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
const { RankTrackingRepository } =
  await import("@/server/features/rank-tracking/repositories/RankTrackingRepository");
const { recheckDoubtfulResults, runLiveCheck } =
  await import("./rankCheckPaths");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CONFIG_ID = "config-1";
const USUAL = ["a.vn", "b.vn", "c.vn", "d.vn", "e.vn", "f.vn"];
const MADE_UP = ["u.com", "v.com", "w.com", "x.com", "y.com", "z.com"];

const step = {
  do: async <T>(
    _name: string,
    _config: unknown,
    callback: () => Promise<T>,
  ): Promise<T> => callback(),
  sleep: async () => {},
};

function read(position: number | null, topDomains: string[]): RankCheckResult {
  return {
    keywordId: "kw",
    keyword: "seo tools",
    position,
    url: position === null ? null : `https://example.com/${position}`,
    serpFeatures: ["organic"],
    topDomains,
  };
}

const rankCheck = vi.fn<() => Promise<RankCheckResult>>();
const rankCheckTaskGet = vi.fn();
const rankCheckTaskPost = vi.fn(
  async (input: {
    tasks: Array<{
      keyword: string;
      keywordId: string;
      device: "desktop" | "mobile";
    }>;
  }) => input.tasks.map((task) => ({ ...task, taskId: "task-1" })),
);

function context(runId: string) {
  return {
    client: { serp: { rankCheck, rankCheckTaskPost, rankCheckTaskGet } },
    keywords: [{ id: "kw", keyword: "seo tools" }],
    devices: "desktop" as const,
    serpDepth: 20,
    domain: "example.com",
    locationCode: 2704,
    languageCode: "vi",
    runId,
    configId: CONFIG_ID,
  };
}

let harness: FreeCheckTestDb;

/** Runs one whole manual check whose reads answer in order. */
async function check(
  runId: string,
  reads: Array<RankCheckResult | Error>,
  trigger: "manual" | "scheduled" = "manual",
) {
  await harness.db.insert(rankCheckRuns).values({
    id: runId,
    configId: CONFIG_ID,
    projectId: PROJECT_ID,
    status: "running",
    keywordsTotal: 1,
  });
  rankCheck.mockReset();
  for (const result of reads) {
    if (result instanceof Error) rankCheck.mockRejectedValueOnce(result);
    else rankCheck.mockResolvedValueOnce(result);
  }
  await runLiveCheck(step, context(runId));
  const stats = await recheckDoubtfulResults(step, context(runId), trigger);
  await RankTrackingRepository.updateRun(runId, { status: "completed" });
  const [snapshot] = await RankTrackingRepository.getSnapshotsForRun(runId);
  return { stats, snapshot };
}

describe("recheckDoubtfulResults", () => {
  beforeEach(async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    rankCheckTaskGet.mockReset();
    rankCheckTaskPost.mockClear();
    harness = await createFreeCheckTestDb();
    testDb.current = harness.db;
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
    await check("run-1", [read(4, USUAL)]);
    await harness.raw.execute(
      "UPDATE rank_snapshots SET checked_at = '2026-10-01 08:00:00'",
    );
  });

  afterEach(() => {
    harness.raw.close();
    testDb.current = null;
    vi.restoreAllMocks();
  });

  it("trusts a keyword's first check and one that matches it", async () => {
    const { stats, snapshot } = await check("run-2", [read(6, USUAL)]);
    expect(stats.rechecked).toBe(0);
    expect(rankCheck).toHaveBeenCalledOnce();
    expect(snapshot).toMatchObject({ position: 6, suspect: false });
  });

  it("replaces a made-up page with a normal second read that ranks", async () => {
    const { snapshot } = await check("run-2", [
      read(null, MADE_UP),
      read(5, USUAL),
    ]);
    expect(snapshot).toMatchObject({
      position: 5,
      url: "https://example.com/5",
      topDomains: JSON.stringify(USUAL),
      suspect: false,
    });
  });

  it("replaces it with a normal second read that lost the site too", async () => {
    const { snapshot } = await check("run-2", [
      read(3, MADE_UP),
      read(null, USUAL),
    ]);
    expect(snapshot).toMatchObject({
      position: null,
      url: null,
      topDomains: JSON.stringify(USUAL),
      suspect: false,
    });
  });

  it("keeps the first read as suspect when the second is made up as well", async () => {
    const { stats, snapshot } = await check("run-2", [
      // A miss and suspicious at once, still one extra read.
      read(null, MADE_UP),
      read(9, MADE_UP.slice(1)),
    ]);
    expect(rankCheck).toHaveBeenCalledTimes(2);
    expect(stats).toEqual({ rechecked: 1, replaced: 0 });
    expect(snapshot).toMatchObject({ position: null, suspect: true });
  });

  it("keeps the first read as suspect when a short second page lacks the site", async () => {
    const { stats, snapshot } = await check("run-2", [
      read(3, MADE_UP),
      read(null, USUAL.slice(0, 4)),
    ]);
    expect(stats).toEqual({ rechecked: 1, replaced: 0 });
    expect(snapshot).toMatchObject({
      position: 3,
      topDomains: JSON.stringify(MADE_UP),
      suspect: true,
    });
  });

  it("replaces it with a short second page that has the site", async () => {
    const { snapshot } = await check("run-2", [
      read(null, MADE_UP),
      read(2, USUAL.slice(0, 2)),
    ]);
    expect(snapshot).toMatchObject({
      position: 2,
      topDomains: JSON.stringify(USUAL.slice(0, 2)),
      suspect: false,
    });
  });

  it("keeps the first read as suspect when the second read fails", async () => {
    const { snapshot } = await check("run-2", [
      read(3, MADE_UP),
      new Error("provider down"),
    ]);
    expect(rankCheck).toHaveBeenCalledTimes(2);
    expect(snapshot).toMatchObject({ position: 3, suspect: true });
  });

  it("accepts a lasting change at the next check without another read", async () => {
    await check("run-2", [read(null, MADE_UP), read(null, MADE_UP)]);
    // Ranked again, so only the page itself could make it doubtful.
    const { stats, snapshot } = await check("run-3", [read(12, MADE_UP)]);
    expect(stats.rechecked).toBe(0);
    expect(snapshot).toMatchObject({ position: 12, suspect: false });
  });

  it("still upgrades a plain miss only when the second read finds the site", async () => {
    const found = await check("run-2", [read(null, USUAL), read(7, USUAL)]);
    expect(found.snapshot).toMatchObject({ position: 7, suspect: false });

    const missed = await check("run-3", [
      read(null, USUAL),
      read(null, ["a.vn"]),
    ]);
    expect(missed.stats).toEqual({ rechecked: 1, replaced: 0 });
    expect(missed.snapshot).toMatchObject({
      position: null,
      topDomains: JSON.stringify(USUAL),
      suspect: false,
    });
  });

  it("never lets a made-up second read replace a normal miss", async () => {
    const { snapshot } = await check("run-2", [
      read(null, USUAL),
      read(2, MADE_UP),
    ]);
    expect(snapshot).toMatchObject({ position: null, suspect: false });
  });

  it("queues one task for a scheduled run and never falls back to a live read", async () => {
    rankCheckTaskGet.mockResolvedValue({ status: "failed", message: "nope" });
    const { snapshot } = await check(
      "run-2",
      [read(null, MADE_UP)],
      "scheduled",
    );
    expect(rankCheckTaskPost).toHaveBeenCalledOnce();
    expect(rankCheckTaskPost.mock.calls[0]?.[0].tasks).toHaveLength(1);
    expect(rankCheck).toHaveBeenCalledOnce();
    expect(snapshot).toMatchObject({ position: null, suspect: true });
  });

  it("stores a scheduled second read once it is collected", async () => {
    rankCheckTaskGet
      .mockResolvedValueOnce({ status: "pending" })
      .mockResolvedValueOnce({ status: "completed", result: read(4, USUAL) });
    const { stats, snapshot } = await check(
      "run-2",
      [read(null, MADE_UP)],
      "scheduled",
    );
    expect(rankCheckTaskPost).toHaveBeenCalledOnce();
    expect(stats).toEqual({ rechecked: 1, replaced: 1 });
    expect(snapshot).toMatchObject({ position: 4, suspect: false });
  });
});
