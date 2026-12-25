import { createMcpHandler } from "agents/mcp";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getMcpResource, MCP_SCOPE } from "@/lib/oauth-resource";
import { resolveCloudflareAccessContext } from "@/middleware/ensure-user/cloudflareAccess";
import { resolveLocalNoAuthContext } from "@/middleware/ensure-user/delegated";
import {
  createWorkersOAuthMcpProps,
  MCP_AUTH_CONTEXT_PROP,
  MCP_ROUTE,
  runWithMcpToolAuthContext,
  workersOAuthMcpPropsSchema,
} from "@/server/mcp/context";
import { isHostedOrganizationMember } from "@/server/auth/default-hosted-organization";
import { getPublicOrigin } from "@/server/mcp/public-origin";
import {
  reportRejectedToolInput,
  servePublishedToolList,
} from "@/server/mcp/sdk-hooks";
import { registerOpenSeoMcpTools } from "@/server/mcp/server";
import { version } from "../../../package.json";

// Mirrors the CORS surface createMcpHandler applies to its own responses, so
// the responses this module answers itself stay readable to browser clients.
const MCP_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers":
    "mcp-protocol-version, mcp-session-id, WWW-Authenticate",
};

export function createOpenSeoMcpServer() {
  const server = new McpServer(
    {
      name: "EchoSEO MCP",
      title: "EchoSEO",
      version,
      description:
        "SEO research tools for AI agents: keyword research and metrics, SERP and local SERP results, domain and backlink analysis, rank tracking, and Google Search Console performance.",
      websiteUrl: "https://echoseo.ventrarocket.vn",
      icons: [
        {
          src: "https://echoseo.ventrarocket.vn/android-chrome-512x512.png",
          mimeType: "image/png",
          sizes: ["512x512"],
        },
      ],
    },
    {
      // Bounds schema validation work per tools/call (GHSA-46jr-4wx8-v453).
      // The largest real input is a 700-keyword list, far under this.
      maxToolInputElements: 20_000,
      instructions:
        "EchoSEO research tools use credits. Proceed with normal focused research, but ask the user for confirmation before planned batches over 2,000 credits.",
    },
  );
  registerOpenSeoMcpTools(server);
  // Serving is stateless (a fresh server per request) and no
  // notifications/tools/list_changed is ever sent, so don't advertise one:
  // clients use the capability to decide whether to hold a listen stream
  // open. registerTool sets it to true, hence the override after it.
  server.server.registerCapabilities({ tools: { listChanged: false } });
  servePublishedToolList(server);
  reportRejectedToolInput(server);

  return server;
}

function revokedGrantResponse(request: Request) {
  const resourceMetadataUrl = `${getPublicOrigin(request)}/.well-known/oauth-protected-resource${MCP_ROUTE}`;
  return new Response(
    JSON.stringify({
      error: "invalid_token",
      error_description:
        "This connection's EchoSEO workspace access has ended. Connect EchoSEO again to choose a workspace.",
    }),
    {
      status: 401,
      headers: {
        ...MCP_CORS_HEADERS,
        "Content-Type": "application/json",
        "WWW-Authenticate": `Bearer realm="OAuth", resource_metadata="${resourceMetadataUrl}", error="invalid_token"`,
      },
    },
  );
}

export async function handleAuthenticatedOpenSeoMcpRequest(
  request: Request,
  props: unknown,
  env: unknown,
  ctx: ExecutionContext,
): Promise<Response> {
  const result = workersOAuthMcpPropsSchema.safeParse(props);
  const scopes = result.success
    ? result.data[MCP_AUTH_CONTEXT_PROP].scopes
    : [];

  if (!result.success || !scopes.includes(MCP_SCOPE)) {
    return new Response("MCP auth context required", { status: 403 });
  }

  // A grant is bound to the organization that was active at consent, and
  // refresh copies it verbatim, so it can outlive the membership (member
  // removed). Require a live member row in exactly that organization on every
  // request — tools/list and initialize included, not only the tools that
  // re-check it themselves — with no fallback to another organization. The
  // 401 sends a compliant client back through OAuth, where the new grant binds
  // to whichever organization is active at that consent.
  const { userId, organizationId } = result.data[MCP_AUTH_CONTEXT_PROP];
  if (!(await isHostedOrganizationMember(userId, organizationId))) {
    return revokedGrantResponse(request);
  }

  return handleOpenSeoMcpRequest(request, result.data, env, ctx);
}

export async function handleSelfHostedOpenSeoMcpRequest(
  request: Request,
  authMode: "cloudflare_access" | "local_noauth",
  env: unknown,
  ctx: ExecutionContext,
): Promise<Response> {
  // Self-hosted auth mirrors the app: local_noauth uses the local admin
  // workspace, while cloudflare_access trusts Cloudflare's Access JWT.
  // CORS/preflight still needs to reach the MCP transport before auth context
  // exists, so OPTIONS intentionally bypasses context creation.
  if (request.method === "OPTIONS") {
    return handleOpenSeoMcpRequest(request, undefined, env, ctx);
  }

  const baseUrl = getPublicOrigin(request);
  const context =
    authMode === "local_noauth"
      ? await resolveLocalNoAuthContext()
      : await resolveCloudflareAccessContext(request.headers);
  const props = createWorkersOAuthMcpProps({
    userId: context.userId,
    userEmail: context.userEmail,
    organizationId: context.organizationId,
    clientId: null,
    scopes: [],
    audience: getMcpResource(baseUrl),
    subject: context.userId,
    baseUrl,
  });

  return handleOpenSeoMcpRequest(request, props, env, ctx);
}

function handleOpenSeoMcpRequest(
  request: Request,
  props: ReturnType<typeof createWorkersOAuthMcpProps> | undefined,
  env: unknown,
  ctx: ExecutionContext,
): Promise<Response> {
  // MCP serving is stateless and never publishes a server-initiated message,
  // so there is nothing for a GET listen stream to carry. Left to the SDK, a
  // GET with `Accept: text/event-stream` opens an SSE stream that only ever
  // sends keepalives, pinning the isolate for as long as the client holds it.
  // The spec's answer for a server that offers no such stream is 405.
  if (request.method === "GET") {
    return Promise.resolve(
      new Response("This MCP server does not offer a listen stream", {
        status: 405,
        headers: { ...MCP_CORS_HEADERS, Allow: "POST, DELETE, OPTIONS" },
      }),
    );
  }

  const server = createOpenSeoMcpServer();
  const handler = createMcpHandler(server, {
    route: MCP_ROUTE,
    enableJsonResponse: true,
    authContext: props ? { props } : undefined,
    corsOptions: {
      headers:
        "Authorization, Content-Type, Last-Event-ID, mcp-protocol-version, mcp-session-id",
      exposeHeaders: "mcp-protocol-version, mcp-session-id",
    },
  });

  if (!props) return handler(request, env, ctx);

  return runWithMcpToolAuthContext(props[MCP_AUTH_CONTEXT_PROP], () =>
    handler(request, env, ctx),
  );
}
