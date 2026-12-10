/* eslint-disable max-lines */
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolExtra } from "@/server/mcp/context";
import { MCP_AUTH_CONTEXT_PROP } from "@/server/mcp/context";

const mocks = vi.hoisted(() => ({
  getAccessibleProject: vi.fn(),
  isHostedServerAuthMode: vi.fn(),
  hasSelfHostedGscConfig: vi.fn(),
  GscService: {
    getPerformance: vi.fn(),
    inspectUrls: vi.fn(),
  },
}));

class GscNotConnectedError extends Error {
  constructor(public readonly projectId: string) {
    super("not connected");
    this.name = "GscNotConnectedError";
  }
}
class GscApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: string,
  ) {
    super(message);
    this.name = "GscApiError";
  }

  get apiDisabled(): boolean {
    return this.status === 403 && !!this.body?.includes("SERVICE_DISABLED");
  }
}
class GscTokenError extends Error {}

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: mocks.isHostedServerAuthMode,
}));
// These tools run in hosted mode, which now re-checks live org membership in the
// MCP project-access gate; the caller is a member here (revocation is covered by
// project-auth's own tests).
vi.mock("@/server/auth/default-hosted-organization", () => ({
  isHostedOrganizationMember: () => Promise.resolve(true),
}));
vi.mock("@/server/features/gsc/oauth-config", () => ({
  hasSelfHostedGscConfig: mocks.hasSelfHostedGscConfig,
}));
vi.mock("@/server/features/projects/services/ProjectService", () => ({
  ProjectService: {
    getAccessibleProject: mocks.getAccessibleProject,
  },
}));
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscService: mocks.GscService,
  GscNotConnectedError,
}));
vi.mock("@/server/lib/gscClient", () => ({
  GscApiError,
  GscTokenError,
  GSC_API_DISABLED_MESSAGE: "The Search Console API isn't enabled.",
}));

const authContext = {
  userId: "user_123",
  userEmail: "alice@example.com",
  organizationId: "org_123",
  clientId: "client_123",
  scopes: ["mcp"],
  audience: "https://open-seo.test/mcp",
  subject: "user_123",
  baseUrl: "https://open-seo.test",
};

const toolExtra: ToolExtra = {
  signal: new AbortController().signal,
  requestId: 1,
  sendNotification: vi.fn(),
  sendRequest: vi.fn(),
  authInfo: {
    token: "token",
    clientId: "client_123",
    scopes: ["mcp"],
    resource: new URL("https://open-seo.test/mcp"),
    extra: { [MCP_AUTH_CONTEXT_PROP]: authContext },
  } satisfies AuthInfo,
};

function perfRow(query: string, position: number, impressions: number) {
  return {
    keys: [query],
    clicks: 1,
    impressions,
    ctr: 0.041237113402061855,
    position,
  };
}

function resetMocks() {
  mocks.getAccessibleProject.mockReset();
  mocks.getAccessibleProject.mockResolvedValue({ id: "project_1" });
  mocks.isHostedServerAuthMode.mockReset();
  mocks.isHostedServerAuthMode.mockResolvedValue(true);
  mocks.hasSelfHostedGscConfig.mockReset();
  mocks.hasSelfHostedGscConfig.mockResolvedValue(false);
  mocks.GscService.getPerformance.mockReset();
  mocks.GscService.inspectUrls.mockReset();
}

describe("search console MCP tools", () => {
  beforeEach(resetMocks);

  it("returns performance rows on success and passes filters through", async () => {
    mocks.GscService.getPerformance.mockResolvedValue({
      siteUrl: "https://example.com/",
      connectedBy: "alice@example.com",
      request: {
        dimensions: ["query"],
        startDate: "2026-04-27",
        endDate: "2026-05-25",
        rowLimit: 1000,
      },
      rows: [
        {
          keys: ["seo tools"],
          clicks: 12,
          impressions: 300,
          ctr: 0.04,
          position: 7.5,
        },
      ],
    });
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      {
        projectId: "project_1",
        dimensions: ["query"],
        filters: [
          {
            dimension: "page",
            operator: "equals",
            expression: "https://example.com/x",
          },
        ],
      },
      toolExtra,
    );

    expect(mocks.GscService.getPerformance).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project_1",
        filters: [
          {
            dimension: "page",
            operator: "equals",
            expression: "https://example.com/x",
          },
        ],
      }),
    );
    expect(result.structuredContent).toMatchObject({
      ok: true,
      siteUrl: "https://example.com/",
      rowCount: 1,
    });
    const text = result.content?.[0];
    expect(text?.type === "text" && text.text).toContain(
      "key | clicks | impressions | CTR | position",
    );
    expect(text?.type === "text" && text.text).toContain("seo tools");
    expect(text?.type === "text" && text.text).toContain("4.0%");
  });

  it("filters striking-distance rows server-side and pages in Google's row space", async () => {
    mocks.GscService.getPerformance.mockResolvedValue({
      siteUrl: "https://example.com/",
      connectedBy: "alice@example.com",
      request: {
        dimensions: ["query"],
        startDate: "2026-04-27",
        endDate: "2026-05-25",
        startRow: 100,
      },
      rows: [
        perfRow("top", 2, 900),
        perfRow("near a", 8.04, 400),
        perfRow("too few", 9, 10),
        perfRow("near b", 12, 120),
        perfRow("near c", 15, 80),
      ],
    });
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      {
        projectId: "project_1",
        startRow: 100,
        rowLimit: 2,
        minPosition: 5,
        maxPosition: 20,
        minImpressions: 50,
      },
      toolExtra,
    );

    // A metric filter must widen the fetch to Google's largest page: Google
    // can't filter by position and sorts by clicks, so low-click near-ranking
    // rows sit far past the first 1,000.
    expect(mocks.GscService.getPerformance).toHaveBeenCalledTimes(1);
    expect(mocks.GscService.getPerformance).toHaveBeenCalledWith(
      expect.objectContaining({ rowLimit: 25000, startRow: 100 }),
    );
    expect(result.structuredContent).toMatchObject({
      ok: true,
      rowCount: 2,
      rows: [
        { keys: ["near a"], ctr: 0.0412, position: 8 },
        { keys: ["near b"] },
      ],
      hasMore: true,
      // "near b" is the 4th fetched row (index 3), so the next page is 100+4,
      // not 100+2.
      nextStartRow: 104,
    });
  });

  it("surfaces a not-connected message with a connect URL", async () => {
    mocks.GscService.getPerformance.mockRejectedValue(
      new GscNotConnectedError("project_1"),
    );
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      ok: false,
      reason: "not_connected",
    });
    const first = result.content[0];
    expect(first.type).toBe("text");
    expect(first.type === "text" && first.text).toContain(
      "/p/project_1/settings",
    );
  });

  it("renders an api_error with a reconnect URL on a GSC API failure", async () => {
    mocks.GscService.getPerformance.mockRejectedValue(
      new GscApiError(403, "no access"),
    );
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      ok: false,
      reason: "api_error",
    });
    const first = result.content[0];
    expect(first.type === "text" && first.text).toContain(
      "/p/project_1/settings",
    );
  });

  it("points at setup instead of a reconnect when the Search Console API is disabled", async () => {
    mocks.GscService.getPerformance.mockRejectedValue(
      new GscApiError(403, "denied", '{"reason":"SERVICE_DISABLED"}'),
    );
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      ok: false,
      reason: "gsc_api_disabled",
    });
    const first = result.content[0];
    expect(first.type === "text" && first.text).toContain("isn't enabled");
    expect(first.type === "text" && first.text).not.toContain("reconnect");
  });

  it("returns Discover rows, which carry no position, without inventing one", async () => {
    const discoverRow = {
      keys: ["https://example.com/a"],
      clicks: 5,
      impressions: 90,
      ctr: 0.0555,
    };
    mocks.GscService.getPerformance.mockResolvedValue({
      siteUrl: "https://example.com/",
      connectedBy: null,
      request: {
        dimensions: ["page"],
        startDate: "2026-04-28",
        endDate: "2026-05-25",
        rowLimit: 250,
      },
      rows: [discoverRow],
    });
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1", dimensions: ["page"], type: "discover" },
      toolExtra,
    );

    expect(result.structuredContent).toEqual(
      expect.objectContaining({ ok: true, rows: [discoverRow] }),
    );
  });
  it("queries generative AI performance by page and omits unavailable position", async () => {
    const aiRow = {
      keys: ["https://example.com/a"],
      clicks: 5,
      impressions: 90,
      ctr: 0.0555,
    };
    mocks.GscService.getPerformance.mockResolvedValue({
      siteUrl: "https://example.com/",
      connectedBy: null,
      request: {
        dimensions: ["page"],
        scope: "generativeAi",
        startDate: "2026-05-18",
        endDate: "2026-05-25",
        rowLimit: 250,
      },
      rows: [aiRow],
    });
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");
    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1", scope: "generativeAi" },
      toolExtra,
    );

    expect(mocks.GscService.getPerformance).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: "generativeAi",
        dimensions: undefined,
      }),
    );
    expect(result.structuredContent).toEqual(
      expect.objectContaining({
        ok: true,
        scope: "generativeAi",
        dimensions: ["page"],
        rows: [aiRow],
      }),
    );
    const text = result.content?.[0];
    expect(text?.type === "text" && text.text).toContain("generativeAi");
  });

  it("rejects generative AI requests that ask Google for unavailable dimensions or ranks", async () => {
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");
    const cases = [
      {
        scope: "generativeAi" as const,
        type: "image" as const,
      },
      {
        scope: "generativeAi" as const,
        dimensions: ["query" as const],
      },
      {
        scope: "generativeAi" as const,
        minPosition: 5,
      },
      {
        scope: "generativeAi" as const,
        type: "discover" as const,
        filters: [
          {
            dimension: "device" as const,
            operator: "equals" as const,
            expression: "MOBILE",
          },
        ],
      },
      {
        type: "webMultimodal" as const,
        dimensions: ["query" as const],
      },
    ];
    for (const input of cases) {
      const result = await getSearchConsolePerformanceTool.handler(
        { projectId: "project_1", ...input },
        toolExtra,
      );
      expect(result.structuredContent).toMatchObject({
        ok: false,
        reason: "invalid_request",
      });
    }
    expect(mocks.GscService.getPerformance).not.toHaveBeenCalled();
  });

  it.each([
    [
      "a brand filter with a query filter",
      [
        {
          dimension: "brandedClassification" as const,
          operator: "equals" as const,
          expression: "BRANDED",
        },
        {
          dimension: "query" as const,
          operator: "contains" as const,
          expression: "shoes",
        },
      ],
    ],
    [
      "an unknown brand class",
      [
        {
          dimension: "brandedClassification" as const,
          operator: "equals" as const,
          expression: "branded",
        },
      ],
    ],
  ])("rejects %s before calling Google", async (_label, filters) => {
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1", filters },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      ok: false,
      reason: "invalid_request",
    });
    expect(mocks.GscService.getPerformance).not.toHaveBeenCalled();
  });
});

describe("search console MCP tools: request validation and inspection", () => {
  beforeEach(resetMocks);

  it("rejects searchAppearance combined with another dimension", async () => {
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1", dimensions: ["query", "searchAppearance"] },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      reason: "invalid_request",
    });
    expect(mocks.GscService.getPerformance).not.toHaveBeenCalled();
  });

  it("rejects a half-specified explicit date range", async () => {
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1", startDate: "2026-01-01" },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      reason: "invalid_request",
    });
    expect(mocks.GscService.getPerformance).not.toHaveBeenCalled();
  });

  it("returns a setup message in self-hosted mode without a Google client", async () => {
    mocks.isHostedServerAuthMode.mockResolvedValue(false);
    mocks.hasSelfHostedGscConfig.mockResolvedValue(false);
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      reason: "gsc_oauth_not_configured",
    });
    expect(mocks.GscService.getPerformance).not.toHaveBeenCalled();
  });

  it("allows performance queries in self-hosted mode with a Google client", async () => {
    mocks.isHostedServerAuthMode.mockResolvedValue(false);
    mocks.hasSelfHostedGscConfig.mockResolvedValue(true);
    mocks.GscService.getPerformance.mockResolvedValue({
      siteUrl: "https://example.com/",
      connectedBy: "alice@example.com",
      request: {
        dimensions: ["query"],
        startDate: "2026-04-27",
        endDate: "2026-05-25",
        rowLimit: 1000,
      },
      rows: [],
    });
    const { getSearchConsolePerformanceTool } =
      await import("./search-console-tools");

    const result = await getSearchConsolePerformanceTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(mocks.GscService.getPerformance).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "project_1" }),
    );
    expect(result.structuredContent).toMatchObject({ ok: true });
  });

  it("inspects multiple URLs and reports partial failures inline", async () => {
    mocks.GscService.inspectUrls.mockResolvedValue({
      siteUrl: "sc-domain:example.com",
      connectedBy: "alice@example.com",
      results: [
        {
          url: "https://example.com/a",
          result: {
            indexStatusResult: { verdict: "PASS", coverageState: "Indexed" },
          },
        },
        {
          url: "https://example.com/bad",
          result: null,
          error: "Search Console API error (400)",
        },
      ],
    });
    const { inspectUrlsTool } = await import("./search-console-tools");

    const result = await inspectUrlsTool.handler(
      {
        projectId: "project_1",
        urls: ["https://example.com/a", "https://example.com/bad"],
      },
      toolExtra,
    );

    expect(mocks.GscService.inspectUrls).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project_1",
        urls: ["https://example.com/a", "https://example.com/bad"],
      }),
    );
    expect(result.structuredContent).toMatchObject({
      ok: true,
      siteUrl: "sc-domain:example.com",
    });
    const first = result.content[0];
    expect(first.type === "text" && first.text).toContain("PASS");
    expect(first.type === "text" && first.text).toContain("error:");
  });

  it("surfaces a not-connected message from inspect_urls", async () => {
    mocks.GscService.inspectUrls.mockRejectedValue(
      new GscNotConnectedError("project_1"),
    );
    const { inspectUrlsTool } = await import("./search-console-tools");

    const result = await inspectUrlsTool.handler(
      { projectId: "project_1", urls: ["https://example.com/a"] },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      ok: false,
      reason: "not_connected",
    });
  });

  it("returns a setup message for inspect_urls in self-hosted mode without a Google client", async () => {
    mocks.isHostedServerAuthMode.mockResolvedValue(false);
    mocks.hasSelfHostedGscConfig.mockResolvedValue(false);
    const { inspectUrlsTool } = await import("./search-console-tools");

    const result = await inspectUrlsTool.handler(
      { projectId: "project_1", urls: ["https://example.com/a"] },
      toolExtra,
    );

    expect(result.structuredContent).toMatchObject({
      reason: "gsc_oauth_not_configured",
    });
    expect(mocks.GscService.inspectUrls).not.toHaveBeenCalled();
  });
});
