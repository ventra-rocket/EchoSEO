import {
  normalizeObjectSchema,
  safeParseAsync,
} from "@modelcontextprotocol/sdk/server/zod-compat.js";
import { beforeEach, expect, it, vi } from "vitest";
import { MCP_AUTH_CONTEXT_PROP, type ToolExtra } from "@/server/mcp/context";

const mocks = vi.hoisted(() => ({
  listDrops: vi.fn(),
  build: vi.fn(),
  list: vi.fn(),
  readResult: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({
  env: {},
  DurableObject: class {
    ctx = {};
  },
}));
vi.mock("@/server/features/projects/services/ProjectService", () => ({
  ProjectService: { getAccessibleProject: async () => ({ id: "p1" }) },
}));
vi.mock("@/server/features/gsc/oauth-config", () => ({
  hasSelfHostedGscConfig: async () => true,
}));
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscNotConnectedError: class GscNotConnectedError extends Error {},
}));
vi.mock("@/server/features/search-improvement/SearchDropsService", () => ({
  SearchDropsService: { listDrops: mocks.listDrops },
}));
vi.mock("@/server/features/search-improvement/PageBriefService", () => ({
  PageBriefService: { build: mocks.build },
}));
vi.mock("@/server/features/search-improvement/SearchTaskService", () => ({
  SearchTaskService: { list: mocks.list, readResult: mocks.readResult },
}));

const { GscNotConnectedError } =
  await import("@/server/features/gsc/services/GscService");
const { getPageBriefTool, getSearchDropsTool, getSearchTasksTool } =
  await import("./search-improvement-tools");

const extra: ToolExtra = {
  signal: new AbortController().signal,
  requestId: 1,
  sendNotification: vi.fn(),
  sendRequest: vi.fn(),
  authInfo: {
    token: "token",
    clientId: "client",
    scopes: ["mcp"],
    resource: new URL("https://app.test/mcp"),
    extra: {
      [MCP_AUTH_CONTEXT_PROP]: {
        userId: "u",
        userEmail: "u@test",
        organizationId: "org",
        clientId: "client",
        scopes: ["mcp"],
        audience: "open-seo",
        subject: "u",
        baseUrl: "https://app.test",
      },
    },
  },
};

/** The MCP server refuses an answer that does not fit the tool's own schema. */
async function expectValid(
  tool: {
    config: { outputSchema: Parameters<typeof normalizeObjectSchema>[0] };
  },
  answer: { structuredContent?: unknown },
) {
  const schema = normalizeObjectSchema(tool.config.outputSchema);
  if (!schema) throw new Error("output schema did not normalize");
  expect((await safeParseAsync(schema, answer.structuredContent)).success).toBe(
    true,
  );
}

beforeEach(() => vi.clearAllMocks());

const numbers = { clicks: 10, impressions: 100, position: null };

it("answers with drops, or with how to connect Search Console", async () => {
  mocks.listDrops.mockResolvedValueOnce({
    range: { startDate: "2026-12-01", endDate: "2026-12-07" },
    previous: { startDate: "2026-11-24", endDate: "2026-11-30" },
    drops: [
      { key: "/a", page: null, before: numbers, after: numbers, cause: "ctr" },
    ],
  });
  const drops = await getSearchDropsTool.handler({ projectId: "p1" }, extra);
  await expectValid(getSearchDropsTool, drops);
  expect(mocks.listDrops).toHaveBeenCalledWith({
    projectId: "p1",
    dimension: "page",
    dateRange: "last_28_days",
  });

  mocks.listDrops.mockRejectedValueOnce(new GscNotConnectedError("p1"));
  const refused = await getSearchDropsTool.handler({ projectId: "p1" }, extra);
  await expectValid(getSearchDropsTool, refused);
  expect(refused.structuredContent).toMatchObject({
    ok: false,
    reason: "not_connected",
  });

  // Not Google's fault, so no advice to reconnect.
  mocks.listDrops.mockRejectedValueOnce(new Error("bug"));
  await expect(
    getSearchDropsTool.handler({ projectId: "p1" }, extra),
  ).rejects.toThrow("bug");
});

it("returns a brief for a page that could not be read", async () => {
  mocks.build.mockResolvedValueOnce({
    pageUrl: "https://a.vn/",
    query: "giày",
    searchData: "not_connected",
    page: null,
    missingQueries: [],
    competingPages: [],
    questions: [],
  });
  const answer = await getPageBriefTool.handler(
    { projectId: "p1", pageUrl: "https://a.vn/", query: "giày" },
    extra,
  );
  await expectValid(getPageBriefTool, answer);
  expect(JSON.stringify(answer.content)).toContain("could not be read");
});

it("measures only a task of this project", async () => {
  const task = {
    id: "t1",
    projectId: "p1",
    pageUrl: "https://a.vn/",
    query: "giày",
    note: null,
    changedOn: "2026-12-01",
    createdAt: "",
    updatedAt: "",
  };
  mocks.list.mockResolvedValue([task]);
  mocks.readResult.mockResolvedValue({
    state: "waiting",
    readyOn: "2026-12-11",
  });
  const all = await getSearchTasksTool.handler({ projectId: "p1" }, extra);
  await expectValid(getSearchTasksTool, all);
  expect(mocks.readResult).not.toHaveBeenCalled();

  const one = await getSearchTasksTool.handler(
    { projectId: "p1", taskId: "t1" },
    extra,
  );
  await expectValid(getSearchTasksTool, one);
  expect(one.structuredContent).toMatchObject({ result: { state: "waiting" } });

  mocks.readResult.mockClear();
  await getSearchTasksTool.handler({ projectId: "p1", taskId: "else" }, extra);
  expect(mocks.readResult).not.toHaveBeenCalled();
});
