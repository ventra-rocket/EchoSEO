/**
 * The latest results table, against a real SQLite database: a check that got a
 * made-up results page must not read as a rank or a rank change anywhere.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import {
  projects,
  rankCheckRuns,
  rankSnapshots,
  rankTrackingConfigs,
  rankTrackingKeywords,
} from "@/db/schema";
import { toSqliteTimestamp } from "@/server/features/rank-tracking/rankTrackingTimestamps";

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
const { getLatestResults } = await import("./rankTrackingResults");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CONFIG_ID = "config-1";

let harness: FreeCheckTestDb;

function daysAgo(days: number) {
  return toSqliteTimestamp(new Date(Date.now() - days * 86_400_000));
}

/** One completed desktop check, `days` ago. */
async function snapshot(
  days: number,
  position: number | null,
  suspect = false,
): Promise<string> {
  const checkedAt = daysAgo(days);
  await harness.db.insert(rankCheckRuns).values({
    id: `run-${days}`,
    configId: CONFIG_ID,
    projectId: PROJECT_ID,
    status: "completed",
    keywordsTotal: 1,
    startedAt: checkedAt,
  });
  await harness.db.insert(rankSnapshots).values({
    runId: `run-${days}`,
    trackingKeywordId: "kw",
    keyword: "seo tools",
    device: "desktop",
    position,
    suspect,
    checkedAt,
  });
  return checkedAt;
}

async function desktopResult() {
  const { rows, run } = await getLatestResults(CONFIG_ID, PROJECT_ID, "7d");
  return { desktop: rows[0].desktop, run };
}

describe("getLatestResults with suspect snapshots", () => {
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
    await harness.db.insert(rankTrackingKeywords).values({
      id: "kw",
      configId: CONFIG_ID,
      keyword: "seo tools",
    });
  });

  afterEach(() => {
    harness.raw.close();
    testDb.current = null;
  });

  it("shows the last trusted position when the latest check is suspect", async () => {
    await snapshot(10, 4);
    const trustedAt = await snapshot(3, 5);
    const suspectAt = await snapshot(1, null, true);

    const { desktop, run } = await desktopResult();
    expect(desktop).toMatchObject({
      position: 5,
      previousPosition: 4,
      checkedAt: trustedAt,
      suspectCheckedAt: suspectAt,
    });
    expect(run).toEqual({ id: "run-1", lastCheckedAt: suspectAt });
  });

  it("does not compare with a suspect check", async () => {
    await snapshot(20, 8);
    await snapshot(9, null, true);
    await snapshot(1, 6);

    const { desktop } = await desktopResult();
    expect(desktop).toMatchObject({
      position: 6,
      previousPosition: 8,
      suspectCheckedAt: null,
    });
  });

  it("skips a suspect check when falling back to the earliest one", async () => {
    await snapshot(5, 40, true);
    await snapshot(4, 7);
    await snapshot(1, 6);

    const { desktop } = await desktopResult();
    expect(desktop.previousPosition).toBe(7);
  });

  it("reports no position at all when no check can be trusted", async () => {
    const suspectAt = await snapshot(1, 3, true);

    const { desktop } = await desktopResult();
    expect(desktop).toMatchObject({
      position: null,
      previousPosition: null,
      rankingUrl: null,
      checkedAt: null,
      suspectCheckedAt: suspectAt,
    });
  });
});
