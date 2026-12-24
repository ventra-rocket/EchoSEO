/**
 * The local rank grid MCP tool: it proves the caller owns the project before
 * reading anything, spends no credits, and renders a grid an agent can read.
 */
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MCP_AUTH_CONTEXT_PROP, type ToolExtra } from "@/server/mcp/context";
// Type-only: the tool module itself is imported per test, after resetModules.
import type { getLocalRankGridTool as GridTool } from "./get-local-rank-grid";

const mocks = vi.hoisted(() => ({
  getAccessibleProject: vi.fn(),
  listTrackers: vi.fn(),
  getTrackerDetail: vi.fn(),
  getLatestRunId: vi.fn(),
  getRunGrid: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/features/projects/services/ProjectService", () => ({
  ProjectService: { getAccessibleProject: mocks.getAccessibleProject },
}));
vi.mock("@/server/features/local-seo/LocalRankService", () => ({
  LocalRankService: {
    listTrackers: mocks.listTrackers,
    getTrackerDetail: mocks.getTrackerDetail,
    getLatestRunId: mocks.getLatestRunId,
    getRunGrid: mocks.getRunGrid,
  },
}));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: () => Promise.resolve(false),
}));

const authContext = {
  userId: "user_1",
  userEmail: "owner@example.com",
  organizationId: "org_1",
  clientId: "client_1",
  scopes: ["mcp"],
  audience: "https://app.example/mcp",
  subject: "user_1",
  baseUrl: "https://app.example",
};

const toolExtra: ToolExtra = {
  signal: new AbortController().signal,
  requestId: 1,
  sendNotification: vi.fn(),
  sendRequest: vi.fn(),
  authInfo: {
    token: "token",
    clientId: "client_1",
    scopes: ["mcp"],
    resource: new URL("https://app.example/mcp"),
    extra: { [MCP_AUTH_CONTEXT_PROP]: authContext },
  } satisfies AuthInfo,
};

function cell(row: number, col: number, rank: number | null) {
  return {
    row,
    col,
    latitude: 40.4 + row / 100,
    longitude: -79.9 + col / 100,
    status: "completed" as const,
    rank,
    resultsCount: 20,
    error: null,
    topListings: [],
  };
}

function grid() {
  return {
    run: {
      id: "run_1",
      status: "completed",
      trigger: "manual",
      createdAt: "2026-02-01T10:00:00.000Z",
      completedAt: "2026-02-01T10:05:00.000Z",
      gridSize: 3,
      spacingKm: 1,
      latitude: 40.44,
      longitude: -79.99,
      cid: "123",
      businessName: "Acme Cafe",
      domain: null,
      source: "brightdata",
      error: null,
    },
    summary: {},
    keywords: [
      {
        keyword: "coffee",
        summary: {
          points: 9,
          completed: 9,
          failed: 0,
          pending: 0,
          found: 8,
          top3: 3,
          averageRank: 4.5,
          top3Percent: 33,
          resultsMin: 12,
          resultsMax: 20,
        },
        cells: [
          cell(0, 0, 1),
          cell(0, 1, 2),
          cell(0, 2, null),
          cell(1, 0, 4),
          cell(1, 1, 3),
          cell(1, 2, 7),
          cell(2, 0, 12),
          cell(2, 1, 9),
          cell(2, 2, 11),
        ],
        competitors: [
          {
            title: "Rival Cafe",
            cid: "9",
            domain: null,
            rating: 4.2,
            reviews: 30,
            appearances: 7,
            top3: 4,
            averageRank: 2.1,
          },
        ],
      },
    ],
    competitors: [],
  };
}

let getLocalRankGridTool: typeof GridTool;

beforeEach(async () => {
  vi.resetModules();
  mocks.getAccessibleProject.mockResolvedValue({ id: "project_1" });
  mocks.listTrackers.mockResolvedValue([]);
  mocks.getLatestRunId.mockResolvedValue("run_1");
  mocks.getRunGrid.mockResolvedValue(grid());
  // Static import would bind before the mocks above are configured.
  ({ getLocalRankGridTool } = await import("./get-local-rank-grid"));
});

function text(result: { content?: { type: string; text?: string }[] }) {
  return (result.content ?? [])
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join("\n");
}

describe("get_local_rank_grid access", () => {
  it("refuses a project the caller does not own, reading nothing", async () => {
    mocks.getAccessibleProject.mockResolvedValue(undefined);

    await expect(
      getLocalRankGridTool.handler(
        { projectId: "someone_elses_project", trackerId: "tracker_1" },
        toolExtra,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.getRunGrid).not.toHaveBeenCalled();
    expect(mocks.listTrackers).not.toHaveBeenCalled();
  });

  it("always pairs a caller-supplied tracker and run with the authorized project", async () => {
    await getLocalRankGridTool.handler(
      {
        projectId: "project_1",
        trackerId: "tracker_from_elsewhere",
        runId: "run_from_elsewhere",
      },
      toolExtra,
    );

    expect(mocks.getRunGrid).toHaveBeenCalledWith(
      "project_1",
      "tracker_from_elsewhere",
      "run_from_elsewhere",
    );
  });
});

describe("get_local_rank_grid output", () => {
  it("is annotated read-only and says it spends no credits", () => {
    expect(getLocalRankGridTool.config.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
    });
    expect(getLocalRankGridTool.config.description).toContain("no credits");
  });

  it("lists the project's trackers when no tracker is named", async () => {
    mocks.listTrackers.mockResolvedValue([
      {
        id: "tracker_1",
        businessName: "Acme Cafe",
        gridSize: 3,
        keywordCount: 2,
        latestRun: { status: "completed" },
      },
    ]);

    const result = await getLocalRankGridTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(text(result)).toContain("tracker_1  Acme Cafe  3×3  keywords:2");
    expect(mocks.getRunGrid).not.toHaveBeenCalled();
  });

  it("renders one row per grid row, north first, with misses as dashes", async () => {
    const result = await getLocalRankGridTool.handler(
      { projectId: "project_1", trackerId: "tracker_1" },
      toolExtra,
    );

    const body = text(result);
    expect(body).toContain("  1  2  -");
    expect(body).toContain("  4  3  7");
    expect(body).toContain(" 12  9 11");
    expect(body).toContain("average rank 4.5");
    // A dash means nothing without the depth it was read to.
    expect(body).toContain("Listings returned per point: 12 to 20.");
    expect(body).toContain("Searched through Bright Data.");
    expect(body).toContain("Rival Cafe (7 pts, avg 2.1)");
  });

  it("says a tracker has no runs instead of inventing a grid", async () => {
    mocks.getLatestRunId.mockResolvedValue(null);
    mocks.getTrackerDetail.mockResolvedValue({});

    const result = await getLocalRankGridTool.handler(
      { projectId: "project_1", trackerId: "tracker_1" },
      toolExtra,
    );

    expect(text(result)).toContain("has no runs yet");
    // The tracker is still checked against the project before answering.
    expect(mocks.getTrackerDetail).toHaveBeenCalledWith(
      "project_1",
      "tracker_1",
    );
  });
});
