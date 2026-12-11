import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { MCP_AUTH_CONTEXT_PROP, type ToolExtra } from "@/server/mcp/context";

const { getAccessibleProject, getOverview } = vi.hoisted(() => ({
  getAccessibleProject: vi.fn(),
  getOverview: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/features/projects/services/ProjectService", () => ({
  ProjectService: { getAccessibleProject },
}));
vi.mock("@/server/features/ai-visibility/aiVisibilityService", () => ({
  getAiVisibilityOverview: getOverview,
}));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: () => Promise.resolve(false),
}));

import { getAiVisibilityTool } from "./get-ai-visibility";

const toolExtra: ToolExtra = {
  signal: new AbortController().signal,
  requestId: 1,
  sendNotification: vi.fn(),
  sendRequest: vi.fn(),
  authInfo: {
    token: "token",
    clientId: "client_123",
    scopes: ["mcp"],
    resource: new URL("https://echo-seo.test/mcp"),
    extra: {
      [MCP_AUTH_CONTEXT_PROP]: {
        userId: "user_123",
        userEmail: "alice@example.com",
        organizationId: "org_123",
        clientId: "client_123",
        scopes: ["mcp"],
        audience: "https://echo-seo.test/mcp",
        subject: "user_123",
        baseUrl: "https://echo-seo.test",
      },
    },
  } satisfies AuthInfo,
};

const rate = (completed: number, mentioned: number) => ({
  completed,
  mentioned,
  rate: completed ? (mentioned / completed) * 100 : null,
});

function overview(configured: boolean) {
  return {
    configured,
    settings: {
      brandName: "Acme",
      brandDomain: "acme.com",
      engines: ["chat_gpt", "claude"],
    },
    latestRun: configured
      ? { id: "run_1", status: "partial", createdAt: "2026-12-08T05:00:00Z" }
      : null,
    results: {
      overall: rate(4, 2),
      trend: [],
      prompts: [
        {
          promptId: "p1",
          text: "best crm",
          topic: null,
          branded: false,
          engines: { chat_gpt: { ...rate(2, 1), latest: "mentioned" } },
          overall: rate(2, 1),
          competitorsNamed: ["Globex"],
        },
      ],
      share: [],
      citedDomains: [],
    },
  };
}

describe("get_ai_visibility", () => {
  beforeEach(() => {
    getAccessibleProject.mockReset();
    getOverview.mockReset();
  });

  it("refuses a project outside the caller's access and reads nothing", async () => {
    getAccessibleProject.mockResolvedValue(null);
    await expect(
      getAiVisibilityTool.handler({ projectId: "foreign" }, toolExtra),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(getOverview).not.toHaveBeenCalled();
  });

  it("reads the authorized project's stored results", async () => {
    getAccessibleProject.mockResolvedValue({ id: "p_ok" });
    getOverview.mockResolvedValue(overview(true));
    const result = await getAiVisibilityTool.handler(
      { projectId: "p_ok" },
      toolExtra,
    );
    expect(getOverview).toHaveBeenCalledWith(
      expect.objectContaining({ id: "p_ok" }),
    );
    const text =
      result.content[0].type === "text" ? result.content[0].text : "";
    expect(text).toContain("50% (1/2)");
    expect(text).toContain("Globex");
    expect(result.structuredContent).toMatchObject({
      configured: true,
      brand: { name: "Acme", domain: "acme.com" },
    });
  });

  it("says prompt tracking is not set up instead of showing defaults", async () => {
    getAccessibleProject.mockResolvedValue({ id: "p_ok" });
    getOverview.mockResolvedValue(overview(false));
    const result = await getAiVisibilityTool.handler(
      { projectId: "p_ok" },
      toolExtra,
    );
    expect(result.structuredContent).toMatchObject({
      configured: false,
      brand: null,
    });
  });
});
