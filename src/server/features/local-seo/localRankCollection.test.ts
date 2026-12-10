/**
 * What one run's searches do to the saved grid: a point is saved once with
 * the business's rank, a refusal fails that point only, an account-wide
 * refusal stops the run, and a run that stops early is recorded as partial.
 * Runs against a real SQLite database with the DataForSEO client mocked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { AppError } from "@/server/lib/errors";
import type {
  classifyLocalSearchError as classify,
  finalizeLocalRun as finalize,
  prepareLocalRun as prepare,
  searchLocalPoints as search,
} from "./localRankCollection";

const { testDb, localSearch } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  localSearch: vi.fn(),
}));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));
vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/dataforseo", () => ({
  createDataforseoClient: () => ({ serp: { local: localSearch } }),
}));

const CUSTOMER = {
  userId: "user_1",
  userEmail: "owner@example.com",
  organizationId: "org_1",
  projectId: "project_1",
};

function mapsItem(title: string, cid: string, extra = {}) {
  return { type: "maps_search", title, cid, ...extra };
}

let harness: FreeCheckTestDb;
let prepareLocalRun: typeof prepare;
let searchLocalPoints: typeof search;
let finalizeLocalRun: typeof finalize;
let classifyLocalSearchError: typeof classify;

async function seedRun(
  points: { keyword: string; row: number; col: number }[],
) {
  await harness.raw.executeMultiple(`
    INSERT INTO organization (id, name, slug, created_at)
      VALUES ('org_1', 'Org', 'org', 0);
    INSERT INTO projects (id, organization_id, name)
      VALUES ('project_1', 'org_1', 'One');
    INSERT INTO local_rank_trackers
      (id, project_id, business_name, cid, latitude, longitude, grid_size,
       spacing_km, distance_unit, language_code, country_code, schedule_interval,
       created_at, updated_at)
      VALUES ('tracker_1', 'project_1', 'Acme Cafe', '123', 40.44, -79.99, 3, 1,
              'km', 'en', 'US', 'manual', '2026-01-01', '2026-01-01');
    INSERT INTO local_rank_runs
      (id, tracker_id, project_id, trigger, status, grid_size, spacing_km,
       latitude, longitude, cid, business_name, points_total, created_at)
      VALUES ('run_1', 'tracker_1', 'project_1', 'manual', 'queued', 3, 1,
              40.44, -79.99, '123', 'Acme Cafe', ${points.length}, '2026-01-01');
  `);
  await harness.raw.executeMultiple(
    points
      .map(
        (point, index) =>
          `INSERT INTO local_rank_points (id, run_id, keyword, row, col, latitude, longitude, status) VALUES ('point_${index}', 'run_1', '${point.keyword}', ${point.row}, ${point.col}, 40.4, -79.9, 'pending');`,
      )
      .join("\n"),
  );
}

async function readPoints() {
  const result = await harness.raw.execute(
    "SELECT id, status, rank, results_count, error FROM local_rank_points ORDER BY id",
  );
  return result.rows;
}

beforeEach(async () => {
  harness = await createFreeCheckTestDb();
  testDb.current = harness.db;
  localSearch.mockReset();
  vi.resetModules();
  ({
    prepareLocalRun,
    searchLocalPoints,
    finalizeLocalRun,
    classifyLocalSearchError,
  } = await import("./localRankCollection"));
});

describe("prepareLocalRun", () => {
  it("marks the run running and returns its pending searches", async () => {
    await seedRun([
      { keyword: "coffee", row: 0, col: 0 },
      { keyword: "coffee", row: 0, col: 1 },
    ]);

    const plan = await prepareLocalRun("project_1", "run_1");

    expect(plan?.points).toHaveLength(2);
    expect(plan?.target).toEqual({
      cid: "123",
      businessName: "Acme Cafe",
      domain: null,
    });
    const run = await harness.raw.execute(
      "SELECT status FROM local_rank_runs WHERE id = 'run_1'",
    );
    expect(run.rows[0].status).toBe("running");
  });

  it("buys nothing for a run that already finished", async () => {
    await seedRun([{ keyword: "coffee", row: 0, col: 0 }]);
    await harness.raw.execute(
      "UPDATE local_rank_runs SET status = 'completed' WHERE id = 'run_1'",
    );

    expect(await prepareLocalRun("project_1", "run_1")).toBeNull();
  });
});

describe("searchLocalPoints", () => {
  const plan = {
    runId: "run_1",
    languageCode: "en",
    zoom: 13,
    target: { cid: "123", businessName: "Acme Cafe", domain: null },
  };

  it("saves each point's rank and the listings behind it", async () => {
    await seedRun([{ keyword: "coffee", row: 1, col: 1 }]);
    localSearch.mockResolvedValue([
      mapsItem("Rival Cafe", "1"),
      mapsItem("Acme Cafe", "123"),
    ]);

    const outcome = await searchLocalPoints(
      plan,
      [{ id: "point_0", keyword: "coffee", latitude: 40.4, longitude: -79.9 }],
      CUSTOMER,
    );

    expect(outcome.stop).toBeNull();
    expect(await readPoints()).toMatchObject([
      { id: "point_0", status: "completed", rank: 2, results_count: 2 },
    ]);
    expect(localSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        keyword: "coffee",
        locationCoordinate: "40.4,-79.9,13z",
        searchType: "maps",
      }),
    );
  });

  it("saves a completed point with no rank when the business is absent", async () => {
    await seedRun([{ keyword: "coffee", row: 1, col: 1 }]);
    localSearch.mockResolvedValue([mapsItem("Rival Cafe", "1")]);

    await searchLocalPoints(
      plan,
      [{ id: "point_0", keyword: "coffee", latitude: 40.4, longitude: -79.9 }],
      CUSTOMER,
    );

    expect(await readPoints()).toMatchObject([
      { status: "completed", rank: null, results_count: 1 },
    ]);
  });

  it("keeps the batch's other paid results when one search is refused", async () => {
    await seedRun([
      { keyword: "coffee", row: 0, col: 0 },
      { keyword: "coffee", row: 0, col: 1 },
    ]);
    localSearch
      .mockResolvedValueOnce([mapsItem("Acme Cafe", "123")])
      .mockRejectedValueOnce(new Error("DataForSEO HTTP 500 on /v3/serp"));

    const outcome = await searchLocalPoints(
      plan,
      [
        { id: "point_0", keyword: "coffee", latitude: 40.4, longitude: -79.9 },
        { id: "point_1", keyword: "coffee", latitude: 40.4, longitude: -79.8 },
      ],
      CUSTOMER,
    );

    expect(outcome.stop).toBeNull();
    expect(await readPoints()).toMatchObject([
      { id: "point_0", status: "completed", rank: 1 },
      { id: "point_1", status: "failed", error: "provider_error" },
    ]);
    // One search per point: a failed point is never searched again here.
    expect(localSearch).toHaveBeenCalledTimes(2);
  });

  it("asks the run to stop when the account itself is refused", async () => {
    await seedRun([{ keyword: "coffee", row: 0, col: 0 }]);
    localSearch.mockRejectedValue(
      new AppError(
        "DATAFORSEO_KEY_MISSING",
        "No DataForSEO API key configured",
      ),
    );

    const outcome = await searchLocalPoints(
      plan,
      [{ id: "point_0", keyword: "coffee", latitude: 40.4, longitude: -79.9 }],
      CUSTOMER,
    );

    expect(outcome.stop).toBe("key_missing");
    expect(await readPoints()).toMatchObject([
      { status: "failed", error: "key_missing" },
    ]);
  });
});

describe("searchLocalPoints re-checks before paying", () => {
  const plan = {
    runId: "run_1",
    languageCode: "en",
    zoom: 13,
    target: { cid: "123", businessName: "Acme Cafe", domain: null },
  };
  const batch = [
    { id: "point_0", keyword: "coffee", latitude: 40.4, longitude: -79.9 },
    { id: "point_1", keyword: "coffee", latitude: 40.4, longitude: -79.8 },
  ];

  it("searches only the batch points still pending when a step re-runs", async () => {
    await seedRun([
      { keyword: "coffee", row: 0, col: 0 },
      { keyword: "coffee", row: 0, col: 1 },
    ]);
    // point_0 was saved by an earlier execution of this same step.
    await harness.raw.execute(
      "UPDATE local_rank_points SET status = 'completed', rank = 3 WHERE id = 'point_0'",
    );
    localSearch.mockResolvedValue([mapsItem("Acme Cafe", "123")]);

    const outcome = await searchLocalPoints(plan, batch, CUSTOMER);

    expect(outcome.stop).toBeNull();
    expect(localSearch).toHaveBeenCalledTimes(1);
    expect(await readPoints()).toMatchObject([
      { id: "point_0", status: "completed", rank: 3 },
      { id: "point_1", status: "completed", rank: 1 },
    ]);
  });

  it("buys nothing for a batch already fully saved, without stopping the run", async () => {
    await seedRun([{ keyword: "coffee", row: 0, col: 0 }]);
    await harness.raw.execute(
      "UPDATE local_rank_points SET status = 'completed', rank = 2",
    );

    const outcome = await searchLocalPoints(plan, [batch[0]], CUSTOMER);

    expect(outcome.stop).toBeNull();
    expect(localSearch).not.toHaveBeenCalled();
  });

  it("stops the run without searching once the run was closed", async () => {
    await seedRun([
      { keyword: "coffee", row: 0, col: 0 },
      { keyword: "coffee", row: 0, col: 1 },
    ]);
    await harness.raw.execute(
      "UPDATE local_rank_runs SET status = 'partial' WHERE id = 'run_1'",
    );

    const outcome = await searchLocalPoints(plan, batch, CUSTOMER);

    expect(outcome.stop).toBe("run_stopped");
    expect(localSearch).not.toHaveBeenCalled();
  });

  it("stops the run without searching once the tracker was deleted", async () => {
    await seedRun([{ keyword: "coffee", row: 0, col: 0 }]);
    await harness.raw.execute("DELETE FROM local_rank_trackers");

    const outcome = await searchLocalPoints(plan, [batch[0]], CUSTOMER);

    expect(outcome.stop).toBe("run_stopped");
    expect(localSearch).not.toHaveBeenCalled();
  });
});

describe("classifyLocalSearchError", () => {
  it("tells an account refusal from one search going wrong", () => {
    expect(
      classifyLocalSearchError(new AppError("DATAFORSEO_AUTH_FAILED")),
    ).toBe("auth_failed");
    expect(classifyLocalSearchError(new AppError("INSUFFICIENT_CREDITS"))).toBe(
      "insufficient_credits",
    );
    expect(
      classifyLocalSearchError(new Error("DataForSEO HTTP 403 on /v3/serp")),
    ).toBe("auth_failed");
    expect(classifyLocalSearchError(new Error("socket hang up"))).toBe(
      "provider_error",
    );
  });
});

describe("finalizeLocalRun", () => {
  it("records a run that saved some points as partial and fails the rest", async () => {
    await seedRun([
      { keyword: "coffee", row: 0, col: 0 },
      { keyword: "coffee", row: 0, col: 1 },
    ]);
    await harness.raw.execute(
      "UPDATE local_rank_points SET status = 'completed', rank = 2 WHERE id = 'point_0'",
    );

    await finalizeLocalRun("run_1", "insufficient_credits");

    const run = await harness.raw.execute(
      "SELECT status, error, completed_at FROM local_rank_runs WHERE id = 'run_1'",
    );
    expect(run.rows[0]).toMatchObject({
      status: "partial",
      error: "insufficient_credits",
    });
    expect(run.rows[0].completed_at).toBeTruthy();
    expect(await readPoints()).toMatchObject([
      { id: "point_0", status: "completed" },
      { id: "point_1", status: "failed", error: "insufficient_credits" },
    ]);
  });

  it("completes a run whose every point was saved", async () => {
    await seedRun([{ keyword: "coffee", row: 0, col: 0 }]);
    await harness.raw.execute(
      "UPDATE local_rank_points SET status = 'completed', rank = 1",
    );

    await finalizeLocalRun("run_1");

    const run = await harness.raw.execute(
      "SELECT status, error FROM local_rank_runs WHERE id = 'run_1'",
    );
    expect(run.rows[0]).toMatchObject({ status: "completed", error: null });
  });

  it("leaves a run that was already closed as it was", async () => {
    await seedRun([{ keyword: "coffee", row: 0, col: 0 }]);
    await harness.raw.execute(
      "UPDATE local_rank_runs SET status = 'partial', error = 'run_stopped', completed_at = 'then'",
    );

    await finalizeLocalRun("run_1", "key_missing");

    const run = await harness.raw.execute(
      "SELECT status, error, completed_at FROM local_rank_runs WHERE id = 'run_1'",
    );
    expect(run.rows[0]).toMatchObject({
      status: "partial",
      error: "run_stopped",
      completed_at: "then",
    });
  });

  it("fails a run that saved nothing", async () => {
    await seedRun([{ keyword: "coffee", row: 0, col: 0 }]);

    await finalizeLocalRun("run_1");

    const run = await harness.raw.execute(
      "SELECT status FROM local_rank_runs WHERE id = 'run_1'",
    );
    expect(run.rows[0].status).toBe("failed");
  });
});
