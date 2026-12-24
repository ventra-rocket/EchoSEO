/**
 * The local rank grid's cron: only a tracker whose owner turned a schedule on
 * runs, each slot is claimed once before anything is bought, and a workspace
 * without a key or a plan is skipped with a reason instead of charged.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import type { runScheduledLocalRankRuns as runScheduled } from "./scheduledLocalRankRuns";

const mocks = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  isHosted: { current: true },
  orgMayUsePaidFeatures: vi.fn(),
  resolveCredentials: vi.fn(),
  resolveAccess: vi.fn(),
  env: { current: {} } as { current: Record<string, string | undefined> },
}));

vi.mock("@/db", () => ({
  get db() {
    return mocks.testDb.current;
  },
}));
vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/billing/subscription", () => ({
  orgMayUsePaidFeatures: mocks.orgMayUsePaidFeatures,
}));
vi.mock("@/server/lib/dataforseo/resolve-credentials", () => ({
  resolveDataforseoCredentials: mocks.resolveCredentials,
}));
vi.mock("@/server/lib/dataforseo/credential-access-policy", () => ({
  resolveDataforseoCredentialAccess: mocks.resolveAccess,
}));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: () => Promise.resolve(mocks.isHosted.current),
  getOptionalEnvValue: async (name: string) => mocks.env.current[name],
}));

const PAST = "2020-01-01T00:00:00.000Z";
const FUTURE = "2999-01-01T00:00:00.000Z";

let harness: FreeCheckTestDb;
let workflow: { create: ReturnType<typeof vi.fn> };
let runScheduledLocalRankRuns: typeof runScheduled;

async function seedTracker(
  id: string,
  options: { nextCheckAt: string | null; interval: string; keywords: number },
) {
  await harness.raw.execute({
    sql: `INSERT INTO local_rank_trackers
      (id, project_id, business_name, cid, latitude, longitude, grid_size,
       spacing_km, distance_unit, language_code, country_code,
       schedule_interval, next_check_at, created_at, updated_at)
      VALUES (?, 'project_1', 'Acme Cafe', '123', 40.44, -79.99, 3, 1, 'km',
              'en', 'US', ?, ?, '2026-01-01', '2026-01-01')`,
    args: [id, options.interval, options.nextCheckAt],
  });
  for (let index = 0; index < options.keywords; index++) {
    await harness.raw.execute({
      sql: "INSERT INTO local_rank_keywords (id, tracker_id, keyword) VALUES (?, ?, ?)",
      args: [`${id}_k${index}`, id, `keyword ${index}`],
    });
  }
}

async function readTracker(id: string) {
  const result = await harness.raw.execute({
    sql: "SELECT next_check_at, last_skip_reason FROM local_rank_trackers WHERE id = ?",
    args: [id],
  });
  const row = result.rows[0];
  return {
    nextCheckAt:
      typeof row.next_check_at === "string" ? row.next_check_at : null,
    lastSkipReason:
      typeof row.last_skip_reason === "string" ? row.last_skip_reason : null,
  };
}

beforeEach(async () => {
  harness = await createFreeCheckTestDb();
  mocks.testDb.current = harness.db;
  mocks.isHosted.current = true;
  mocks.env.current = {};
  mocks.orgMayUsePaidFeatures.mockResolvedValue(true);
  mocks.resolveCredentials.mockResolvedValue({ source: "org" });
  mocks.resolveAccess.mockResolvedValue("byo");
  workflow = { create: vi.fn().mockResolvedValue(undefined) };
  await harness.raw.executeMultiple(`
    INSERT INTO organization (id, name, slug, created_at)
      VALUES ('org_1', 'Org', 'org', 0);
    INSERT INTO projects (id, organization_id, name)
      VALUES ('project_1', 'org_1', 'One');
  `);
  vi.resetModules();
  ({ runScheduledLocalRankRuns } = await import("./scheduledLocalRankRuns"));
});

describe("runScheduledLocalRankRuns", () => {
  it("runs a due tracker once and advances its slot", async () => {
    await seedTracker("tracker_1", {
      nextCheckAt: PAST,
      interval: "weekly",
      keywords: 2,
    });

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(workflow.create).toHaveBeenCalledTimes(1);
    const tracker = await readTracker("tracker_1");
    expect(tracker.nextCheckAt).not.toBe(PAST);
    expect(new Date(tracker.nextCheckAt ?? 0).getTime()).toBeGreaterThan(
      Date.now(),
    );
    const runs = await harness.raw.execute(
      "SELECT trigger, points_total FROM local_rank_runs",
    );
    expect(runs.rows).toMatchObject([
      { trigger: "scheduled", points_total: 18 },
    ]);
  });

  it("leaves manual trackers and trackers not yet due alone", async () => {
    await seedTracker("manual", {
      nextCheckAt: PAST,
      interval: "manual",
      keywords: 2,
    });
    await seedTracker("later", {
      nextCheckAt: FUTURE,
      interval: "weekly",
      keywords: 2,
    });

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(workflow.create).not.toHaveBeenCalled();
    expect((await readTracker("later")).nextCheckAt).toBe(FUTURE);
  });

  it("runs on Bright Data when a self-hosted server has no DataForSEO key", async () => {
    mocks.isHosted.current = false;
    mocks.resolveAccess.mockResolvedValue("unavailable");
    mocks.env.current = {
      BRIGHTDATA_API_KEY: "key",
      BRIGHTDATA_SERP_ZONE: "zone",
    };
    await seedTracker("tracker_1", {
      nextCheckAt: PAST,
      interval: "weekly",
      keywords: 1,
    });

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(workflow.create).toHaveBeenCalledTimes(1);
    const runs = await harness.raw.execute(
      "SELECT source FROM local_rank_runs",
    );
    expect(runs.rows).toMatchObject([{ source: "brightdata" }]);
  });

  it("skips a workspace that no service can search for and records why", async () => {
    mocks.resolveAccess.mockResolvedValue("unavailable");
    await seedTracker("tracker_1", {
      nextCheckAt: PAST,
      interval: "weekly",
      keywords: 2,
    });

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(workflow.create).not.toHaveBeenCalled();
    expect(await readTracker("tracker_1")).toMatchObject({
      lastSkipReason: "key_missing",
    });
  });

  it("skips a workspace whose plan does not include the feature", async () => {
    mocks.orgMayUsePaidFeatures.mockResolvedValue(false);
    await seedTracker("tracker_1", {
      nextCheckAt: PAST,
      interval: "weekly",
      keywords: 2,
    });

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(workflow.create).not.toHaveBeenCalled();
    expect(await readTracker("tracker_1")).toMatchObject({
      lastSkipReason: "plan_required",
    });
  });

  it("makes no plan call in a self-hosted deployment", async () => {
    mocks.isHosted.current = false;
    await seedTracker("tracker_1", {
      nextCheckAt: PAST,
      interval: "weekly",
      keywords: 1,
    });

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(mocks.orgMayUsePaidFeatures).not.toHaveBeenCalled();
    expect(workflow.create).toHaveBeenCalledTimes(1);
  });

  it("advances a tracker with no keywords instead of leaving it due forever", async () => {
    await seedTracker("tracker_1", {
      nextCheckAt: PAST,
      interval: "monthly",
      keywords: 0,
    });

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(workflow.create).not.toHaveBeenCalled();
    const tracker = await readTracker("tracker_1");
    expect(tracker.lastSkipReason).toBe("no_keywords");
    expect(tracker.nextCheckAt).not.toBe(PAST);
  });

  it("gives the slot back when a run of that tracker is already going", async () => {
    await seedTracker("tracker_1", {
      nextCheckAt: PAST,
      interval: "weekly",
      keywords: 1,
    });
    await harness.raw.execute(`
      INSERT INTO local_rank_runs
        (id, tracker_id, project_id, trigger, status, grid_size, spacing_km,
         latitude, longitude, business_name, points_total, created_at)
        VALUES ('run_live', 'tracker_1', 'project_1', 'manual', 'running', 3, 1,
                40.44, -79.99, 'Acme Cafe', 9, '${new Date().toISOString()}')
    `);

    await runScheduledLocalRankRuns({ LOCAL_RANK_WORKFLOW: workflow });

    expect(workflow.create).not.toHaveBeenCalled();
    expect((await readTracker("tracker_1")).nextCheckAt).toBe(PAST);
  });
});
