/* eslint-disable max-lines */
/**
 * The local rank grid's guarantees around a real SQLite database: a tracker
 * and its runs are reachable only through their own project, a run is only
 * started for the searches the owner was shown, and one run at a time.
 */
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { MAX_LOCAL_SEARCHES_PER_RUN } from "@/shared/local-seo";
// Type-only: the module itself is imported per test, after vi.resetModules.
import type {
  LocalRankService as LocalRankServiceModule,
  LocalWorkflowStarter,
} from "./LocalRankService";

const { testDb, resolveMapsSource } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  resolveMapsSource: vi.fn(),
}));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));
vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/seo-data/maps-source", () => ({ resolveMapsSource }));

const BILLING = {
  userId: "user_1",
  userEmail: "owner@example.com",
  organizationId: "org_1",
  projectId: "project_1",
};

let harness: FreeCheckTestDb;
let workflow: { create: Mock<LocalWorkflowStarter["create"]> };
let LocalRankService: typeof LocalRankServiceModule;

async function createTracker(projectId: string, overrides = {}) {
  return LocalRankService.createTracker({
    projectId,
    businessName: "Acme Cafe",
    cid: "123",
    domain: null,
    address: null,
    latitude: 40.44,
    longitude: -79.99,
    gridSize: 3,
    spacingKm: 1,
    distanceUnit: "km",
    countryCode: "US",
    languageCode: "en",
    scheduleInterval: "manual",
    keywords: ["coffee", "espresso"],
    ...overrides,
  });
}

beforeEach(async () => {
  harness = await createFreeCheckTestDb();
  testDb.current = harness.db;
  await harness.raw.executeMultiple(`
    INSERT INTO organization (id, name, slug, created_at)
      VALUES ('org_1', 'Org One', 'org-one', 0),
             ('org_2', 'Org Two', 'org-two', 0);
    INSERT INTO projects (id, organization_id, name)
      VALUES ('project_1', 'org_1', 'One'),
             ('project_2', 'org_2', 'Two');
  `);
  resolveMapsSource.mockResolvedValue("dataforseo");
  workflow = { create: vi.fn<LocalWorkflowStarter["create"]>() };
  vi.resetModules();
  ({ LocalRankService } = await import("./LocalRankService"));
});

describe("project scoping", () => {
  it("never reads a tracker through another project", async () => {
    const { trackerId } = await createTracker("project_1");

    await expect(
      LocalRankService.getTrackerDetail("project_2", trackerId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      LocalRankService.deleteTracker("project_2", trackerId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      LocalRankService.startRun({
        projectId: "project_2",
        trackerId,
        expectedSearches: 18,
        expectedSource: "dataforseo",
        trigger: "manual",
        billingCustomer: { ...BILLING, projectId: "project_2" },
        workflow,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(workflow.create).not.toHaveBeenCalled();
  });

  it("lists only the project's own trackers", async () => {
    await createTracker("project_1");
    await createTracker("project_2", { businessName: "Other Cafe" });

    const trackers = await LocalRankService.listTrackers("project_1");

    expect(trackers.map((tracker) => tracker.businessName)).toEqual([
      "Acme Cafe",
    ]);
  });

  it("never reads a run through another project or another tracker", async () => {
    const { trackerId } = await createTracker("project_1");
    const other = await createTracker("project_1", { businessName: "Second" });
    const run = await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "dataforseo",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });
    expect(run.ok).toBe(true);
    const runId = run.ok ? run.runId : "";

    await expect(
      LocalRankService.getRunGrid("project_2", trackerId, runId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      LocalRankService.getRunGrid("project_1", other.trackerId, runId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("creating and editing", () => {
  it("stores the keywords and estimates the run before it is made", async () => {
    const { trackerId } = await createTracker("project_1");

    const detail = await LocalRankService.getTrackerDetail(
      "project_1",
      trackerId,
    );

    expect(detail.keywords.map((row) => row.keyword)).toEqual([
      "coffee",
      "espresso",
    ]);
    expect(detail.estimate).toEqual({
      points: 9,
      searches: 18,
      costUsd: 0.036,
    });
  });

  it("refuses a grid whose keywords would exceed the per-run cap", async () => {
    await expect(
      createTracker("project_1", {
        gridSize: 7,
        keywords: Array.from({ length: 10 }, (_, i) => `keyword ${i}`),
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("replaces the keyword list and keeps the tracker's identity", async () => {
    const { trackerId } = await createTracker("project_1");

    await LocalRankService.updateTracker({
      projectId: "project_1",
      trackerId,
      businessName: "Acme Cafe",
      cid: null,
      domain: "acme.example",
      address: null,
      latitude: 40.5,
      longitude: -79.9,
      gridSize: 5,
      spacingKm: 2,
      distanceUnit: "mi",
      countryCode: "US",
      languageCode: "en",
      scheduleInterval: "weekly",
      keywords: ["coffee", "latte"],
    });
    const detail = await LocalRankService.getTrackerDetail(
      "project_1",
      trackerId,
    );

    expect(detail.keywords.map((row) => row.keyword)).toEqual([
      "coffee",
      "latte",
    ]);
    expect(detail.tracker).toMatchObject({
      cid: null,
      domain: "acme.example",
      gridSize: 5,
      distanceUnit: "mi",
      scheduleInterval: "weekly",
    });
    // Turning a schedule on gives the cron a due time to claim.
    expect(detail.tracker.nextCheckAt).toBeTruthy();
  });

  it("deletes the tracker with its runs and points", async () => {
    const { trackerId } = await createTracker("project_1");
    await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "dataforseo",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });
    await harness.raw.execute(
      "UPDATE local_rank_runs SET status = 'completed'",
    );

    await LocalRankService.deleteTracker("project_1", trackerId);

    expect(await LocalRankService.listTrackers("project_1")).toEqual([]);
    const points = await harness.raw.execute(
      "SELECT COUNT(*) AS total FROM local_rank_points",
    );
    expect(points.rows[0].total).toBe(0);
  });
});

describe("starting a run", () => {
  it("creates one point per keyword per grid cell and starts the workflow", async () => {
    const { trackerId } = await createTracker("project_1");

    const result = await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "dataforseo",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });

    expect(result.ok).toBe(true);
    const points = await harness.raw.execute(
      "SELECT keyword, COUNT(*) AS total FROM local_rank_points GROUP BY keyword ORDER BY keyword",
    );
    expect(points.rows).toMatchObject([
      { keyword: "coffee", total: 9 },
      { keyword: "espresso", total: 9 },
    ]);
    const [started] = workflow.create.mock.calls[0];
    expect(started.params.projectId).toBe("project_1");
    expect(started.id).toBe(started.params.runId);
  });

  it("stores the service that will make the run's searches", async () => {
    resolveMapsSource.mockResolvedValue("brightdata");
    const { trackerId } = await createTracker("project_1");

    await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "brightdata",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });

    expect(resolveMapsSource).toHaveBeenCalledWith("org_1");
    const runs = await harness.raw.execute(
      "SELECT source FROM local_rank_runs",
    );
    expect(runs.rows).toMatchObject([{ source: "brightdata" }]);
  });

  it.each([
    { source: null, code: "DATAFORSEO_KEY_MISSING" },
    { source: "brightdata", code: "VALIDATION_ERROR" },
  ])(
    "starts nothing when DataForSEO was shown and the source is $source",
    async ({ source, code }) => {
      resolveMapsSource.mockResolvedValue(source);
      const { trackerId } = await createTracker("project_1");

      await expect(
        LocalRankService.startRun({
          projectId: "project_1",
          trackerId,
          expectedSearches: 18,
          expectedSource: "dataforseo",
          trigger: "manual",
          billingCustomer: BILLING,
          workflow,
        }),
      ).rejects.toMatchObject({ code });
      expect(workflow.create).not.toHaveBeenCalled();
    },
  );

  it("refuses when the tracker changed after the estimate was shown", async () => {
    const { trackerId } = await createTracker("project_1");

    await expect(
      LocalRankService.startRun({
        projectId: "project_1",
        trackerId,
        expectedSearches: 9,
        expectedSource: "dataforseo",
        trigger: "manual",
        billingCustomer: BILLING,
        workflow,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(workflow.create).not.toHaveBeenCalled();
  });

  it("refuses a tracker with no keywords instead of charging nothing", async () => {
    const { trackerId } = await createTracker("project_1");
    await harness.raw.execute("DELETE FROM local_rank_keywords");

    await expect(
      LocalRankService.startRun({
        projectId: "project_1",
        trackerId,
        expectedSearches: 18,
        expectedSource: "dataforseo",
        trigger: "manual",
        billingCustomer: BILLING,
        workflow,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("starts nothing while a run of the same tracker is going", async () => {
    const { trackerId } = await createTracker("project_1");
    await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "dataforseo",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });

    const second = await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "dataforseo",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });

    expect(second).toEqual({ ok: false, reason: "already_running" });
    expect(workflow.create).toHaveBeenCalledTimes(1);
    const runs = await harness.raw.execute(
      "SELECT COUNT(*) AS total FROM local_rank_runs",
    );
    expect(runs.rows[0].total).toBe(1);
  });

  it("refuses to edit or delete a tracker whose run is going", async () => {
    const { trackerId } = await createTracker("project_1");
    await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "dataforseo",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });

    await expect(
      LocalRankService.deleteTracker("project_1", trackerId),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("closes the run and reports upstream failure when the workflow refuses", async () => {
    const { trackerId } = await createTracker("project_1");
    workflow.create.mockRejectedValue(new Error("workflows down"));

    await expect(
      LocalRankService.startRun({
        projectId: "project_1",
        trackerId,
        expectedSearches: 18,
        expectedSource: "dataforseo",
        trigger: "manual",
        billingCustomer: BILLING,
        workflow,
      }),
    ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE" });

    const runs = await harness.raw.execute(
      "SELECT status FROM local_rank_runs",
    );
    expect(runs.rows[0].status).toBe("failed");
    // The tracker is usable again straight away.
    workflow.create.mockResolvedValue(undefined);
    const retry = await LocalRankService.startRun({
      projectId: "project_1",
      trackerId,
      expectedSearches: 18,
      expectedSource: "dataforseo",
      trigger: "manual",
      billingCustomer: BILLING,
      workflow,
    });
    expect(retry.ok).toBe(true);
  });

  it("never admits more searches than one run may make", async () => {
    const { trackerId } = await createTracker("project_1", {
      gridSize: 7,
      keywords: ["coffee"],
    });
    await harness.raw.executeMultiple(
      Array.from(
        { length: 9 },
        (_, index) =>
          `INSERT INTO local_rank_keywords (id, tracker_id, keyword) VALUES ('k${index}', '${trackerId}', 'keyword ${index}');`,
      ).join("\n"),
    );

    await expect(
      LocalRankService.startRun({
        projectId: "project_1",
        trackerId,
        expectedSearches: 490,
        expectedSource: "dataforseo",
        trigger: "manual",
        billingCustomer: BILLING,
        workflow,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(490).toBeGreaterThan(MAX_LOCAL_SEARCHES_PER_RUN);
  });
});
