import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { ToolExtra } from "@/server/mcp/context";
import { MCP_AUTH_CONTEXT_PROP } from "@/server/mcp/context";
import { getSerpResultsTool } from "./get-serp-results";

const mocks = vi.hoisted(() => ({
  getAccessibleProject: vi.fn(),
  createDataforseoClient: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/dataforseo", () => ({
  createDataforseoClient: mocks.createDataforseoClient,
}));
vi.mock("@/server/features/projects/services/ProjectService", () => ({
  ProjectService: {
    getAccessibleProject: mocks.getAccessibleProject,
  },
}));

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
    extra: {
      [MCP_AUTH_CONTEXT_PROP]: {
        userId: "user_123",
        userEmail: "alice@example.com",
        organizationId: "org_123",
        clientId: "client_123",
        scopes: ["mcp"],
        audience: "https://open-seo.test/mcp",
        subject: "user_123",
        baseUrl: "https://open-seo.test",
      },
    },
  } satisfies AuthInfo,
};

const serp = [
  {
    type: "paid",
    rank_group: 1,
    rank_absolute: 1,
    title: "Ad",
    url: "https://ads.example/",
    domain: "ads.example",
  },
  {
    type: "people_also_ask",
    rank_group: 1,
    rank_absolute: 2,
    items: [
      {
        type: "people_also_ask_element",
        title: "What is an SEO tool?",
        expanded_element: [
          {
            url: "https://answer.example/what",
            domain: "answer.example",
            description: "A tool that...",
          },
        ],
      },
      // AI-overview answers load later and come back without fields.
      { type: "people_also_ask_element", title: "Are SEO tools free?" },
    ],
  },
  {
    type: "organic",
    rank_group: 1,
    rank_absolute: 3,
    title: "Best SEO Tools",
    url: "https://example.com/best",
    domain: "example.com",
    description: "desc",
  },
];

const structuredSchema = z.object({
  results: z.array(z.object({ items: z.array(z.unknown()) }).passthrough()),
});

describe("get_serp_results", () => {
  beforeEach(() => {
    mocks.getAccessibleProject.mockReset();
    mocks.getAccessibleProject.mockResolvedValue({ id: "project_1" });
  });

  it("fetches a mobile SERP when asked and defaults to desktop", async () => {
    const live = vi.fn().mockResolvedValue([]);
    mocks.createDataforseoClient.mockReturnValue({ serp: { live } });

    await getSerpResultsTool.handler(
      {
        projectId: "project_1",
        queries: [
          { keyword: "seo tools" },
          { keyword: "seo tools", device: "mobile" },
        ],
      },
      toolExtra,
    );

    expect(live).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ device: "desktop" }),
    );
    expect(live).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ device: "mobile" }),
    );
  });

  it("gives organic rows an organic rank and People Also Ask one row per question", async () => {
    mocks.createDataforseoClient.mockReturnValue({
      serp: { live: vi.fn().mockResolvedValue(serp) },
    });

    const result = await getSerpResultsTool.handler(
      { projectId: "project_1", queries: [{ keyword: "seo tools" }] },
      toolExtra,
    );

    const [first] = structuredSchema.parse(result.structuredContent).results;
    expect(first?.items).toEqual([
      {
        type: "paid",
        rank: 1,
        organicRank: null,
        title: "Ad",
        url: "https://ads.example/",
        domain: "ads.example",
        description: null,
      },
      {
        type: "people_also_ask",
        rank: 2,
        organicRank: null,
        title: "What is an SEO tool?",
        url: "https://answer.example/what",
        domain: "answer.example",
        description: "A tool that...",
      },
      {
        type: "people_also_ask",
        rank: 2,
        organicRank: null,
        title: "Are SEO tools free?",
        url: null,
        domain: null,
        description: null,
      },
      {
        type: "organic",
        rank: 3,
        organicRank: 1,
        title: "Best SEO Tools",
        url: "https://example.com/best",
        domain: "example.com",
        description: "desc",
      },
    ]);
  });
});
