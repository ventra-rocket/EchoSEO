import type { CreateMcpHandlerOptions } from "agents/mcp";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  createWorkersOAuthMcpProps,
  MCP_AUTH_CONTEXT_PROP,
} from "@/server/mcp/context";

const selfHostedAuthMocks = vi.hoisted(() => ({
  resolveCloudflareAccessContext: vi.fn(),
  resolveLocalNoAuthContext: vi.fn(),
}));

const membershipMocks = vi.hoisted(() => ({
  isHostedOrganizationMember: vi.fn<() => Promise<boolean>>(),
}));

const serverMocks = vi.hoisted(() => ({
  nextServerId: 0,
  serverIds: new WeakMap<McpServer, number>(),
  lastServer: undefined as McpServer | undefined,
}));

vi.mock("@/middleware/ensure-user/cloudflareAccess", () => ({
  resolveCloudflareAccessContext:
    selfHostedAuthMocks.resolveCloudflareAccessContext,
}));

vi.mock("@/middleware/ensure-user/delegated", () => ({
  resolveLocalNoAuthContext: selfHostedAuthMocks.resolveLocalNoAuthContext,
}));

vi.mock("@/server/auth/default-hosted-organization", () => ({
  isHostedOrganizationMember: membershipMocks.isHostedOrganizationMember,
}));

vi.mock("@/server/mcp/server", () => ({
  registerOpenSeoMcpTools: vi.fn(),
}));

vi.mock("agents/mcp", () => ({
  createMcpHandler: (_server: McpServer, options: CreateMcpHandlerOptions) => {
    serverMocks.nextServerId += 1;
    serverMocks.serverIds.set(_server, serverMocks.nextServerId);
    serverMocks.lastServer = _server;

    return async () =>
      new Response(
        JSON.stringify({
          serverId: serverMocks.serverIds.get(_server),
          options,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
  },
}));

const ctx: ExecutionContext = {
  waitUntil() {},
  passThroughOnException() {},
  props: {},
};

const transportOptionsSchema = z.object({
  serverId: z.number().optional(),
  options: z.object({
    route: z.string().optional(),
    enableJsonResponse: z.boolean().optional(),
    authContext: z
      .object({
        props: z.record(z.string(), z.unknown()),
      })
      .optional(),
  }),
});

function createMcpRequest() {
  return new Request("https://open-seo.test/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    }),
  });
}

describe("handleSelfHostedOpenSeoMcpRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serverMocks.nextServerId = 0;
    serverMocks.serverIds = new WeakMap<McpServer, number>();
    serverMocks.lastServer = undefined;
    selfHostedAuthMocks.resolveLocalNoAuthContext.mockResolvedValue({
      userId: "local-admin",
      userEmail: "admin@localhost",
      organizationId: "delegated-local-admin",
    });
    selfHostedAuthMocks.resolveCloudflareAccessContext.mockResolvedValue({
      userId: "cloudflare-user",
      userEmail: "person@example.com",
      organizationId: "delegated-cloudflare-user",
    });
  });

  it("accepts local no-auth MCP requests with the local admin context", async () => {
    const { handleSelfHostedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    const response = await handleSelfHostedOpenSeoMcpRequest(
      createMcpRequest(),
      "local_noauth",
      {},
      ctx,
    );
    const body = transportOptionsSchema.parse(await response.json());

    expect(response.status).toBe(200);
    expect(selfHostedAuthMocks.resolveLocalNoAuthContext).toHaveBeenCalled();
    expect(
      body.options.authContext?.props[MCP_AUTH_CONTEXT_PROP],
    ).toMatchObject({
      userId: "local-admin",
      userEmail: "admin@localhost",
      organizationId: "delegated-local-admin",
      clientId: null,
      scopes: [],
      audience: "https://open-seo.test/mcp",
      subject: "local-admin",
      baseUrl: "https://open-seo.test",
    });
  });

  it("accepts Cloudflare Access MCP requests through the existing Access resolver", async () => {
    const { handleSelfHostedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    const response = await handleSelfHostedOpenSeoMcpRequest(
      createMcpRequest(),
      "cloudflare_access",
      {},
      ctx,
    );
    const body = transportOptionsSchema.parse(await response.json());

    expect(response.status).toBe(200);
    expect(
      selfHostedAuthMocks.resolveCloudflareAccessContext,
    ).toHaveBeenCalledWith(expect.any(Headers));
    expect(
      body.options.authContext?.props[MCP_AUTH_CONTEXT_PROP],
    ).toMatchObject({
      userId: "cloudflare-user",
      userEmail: "person@example.com",
      organizationId: "delegated-cloudflare-user",
      clientId: null,
      scopes: [],
      audience: "https://open-seo.test/mcp",
      subject: "cloudflare-user",
      baseUrl: "https://open-seo.test",
    });
  });

  it("lets the MCP transport handle OPTIONS without auth context", async () => {
    const { handleSelfHostedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    const response = await handleSelfHostedOpenSeoMcpRequest(
      new Request("https://open-seo.test/mcp", { method: "OPTIONS" }),
      "cloudflare_access",
      {},
      ctx,
    );
    const body = transportOptionsSchema.parse(await response.json());

    expect(response.status).toBe(200);
    expect(
      selfHostedAuthMocks.resolveCloudflareAccessContext,
    ).not.toHaveBeenCalled();
    expect(body.options.authContext).toBeUndefined();
  });

  // Directory scanners (e.g. Smithery) read server metadata from initialize.
  it("serves directory metadata in the initialize response", async () => {
    const { handleSelfHostedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    await handleSelfHostedOpenSeoMcpRequest(
      createMcpRequest(),
      "local_noauth",
      {},
      ctx,
    );
    const server = serverMocks.lastServer;
    if (!server) throw new Error("MCP server was not created");

    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "0.0.0" });
    await Promise.all([
      client.connect(clientTransport),
      server.connect(serverTransport),
    ]);

    const serverInfo = client.getServerVersion();
    expect(serverInfo).toMatchObject({
      name: "EchoSEO MCP",
      title: "EchoSEO",
      websiteUrl: "https://echoseo.ventrarocket.vn",
      icons: [
        {
          src: "https://echoseo.ventrarocket.vn/android-chrome-512x512.png",
          mimeType: "image/png",
          sizes: ["512x512"],
        },
      ],
    });
    expect(serverInfo?.description).toContain(
      "SEO research tools for AI agents",
    );

    await client.close();
  });
});

function hostedProps(scopes: string[]) {
  return createWorkersOAuthMcpProps({
    userId: "user_1",
    userEmail: "person@example.com",
    organizationId: "org_1",
    clientId: "client_1",
    scopes,
    audience: "https://open-seo.test/mcp",
    subject: "user_1",
    baseUrl: "https://open-seo.test",
  });
}

describe("handleAuthenticatedOpenSeoMcpRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serverMocks.lastServer = undefined;
    membershipMocks.isHostedOrganizationMember.mockResolvedValue(true);
  });

  it("serves a grant whose user is still a member of its organization", async () => {
    const { handleAuthenticatedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    const response = await handleAuthenticatedOpenSeoMcpRequest(
      createMcpRequest(),
      hostedProps(["mcp"]),
      {},
      ctx,
    );

    expect(response.status).toBe(200);
    expect(membershipMocks.isHostedOrganizationMember).toHaveBeenCalledWith(
      "user_1",
      "org_1",
    );
  });

  it("sends a removed member back through OAuth instead of serving the old organization", async () => {
    membershipMocks.isHostedOrganizationMember.mockResolvedValue(false);
    const { handleAuthenticatedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    const response = await handleAuthenticatedOpenSeoMcpRequest(
      createMcpRequest(),
      hostedProps(["mcp"]),
      {},
      ctx,
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toContain(
      'error="invalid_token"',
    );
    expect(response.headers.get("WWW-Authenticate")).toContain(
      'resource_metadata="https://open-seo.test/.well-known/oauth-protected-resource/mcp"',
    );
    // Not even tools/list reaches a server built for the old organization.
    expect(serverMocks.lastServer).toBeUndefined();
  });

  it("refuses a token without the mcp scope before touching membership", async () => {
    const { handleAuthenticatedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    const response = await handleAuthenticatedOpenSeoMcpRequest(
      createMcpRequest(),
      hostedProps([]),
      {},
      ctx,
    );

    expect(response.status).toBe(403);
    expect(membershipMocks.isHostedOrganizationMember).not.toHaveBeenCalled();
  });
});

describe("stateless serving", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serverMocks.lastServer = undefined;
    selfHostedAuthMocks.resolveLocalNoAuthContext.mockResolvedValue({
      userId: "local-admin",
      userEmail: "admin@localhost",
      organizationId: "delegated-local-admin",
    });
  });

  it("answers a GET listen stream with 405 instead of holding an SSE stream open", async () => {
    const { handleSelfHostedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");

    const response = await handleSelfHostedOpenSeoMcpRequest(
      new Request("https://open-seo.test/mcp", {
        method: "GET",
        headers: { Accept: "text/event-stream" },
      }),
      "local_noauth",
      {},
      ctx,
    );

    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST, DELETE, OPTIONS");
    expect(serverMocks.lastServer).toBeUndefined();
  });
});
