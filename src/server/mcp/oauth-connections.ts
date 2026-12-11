import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import { sort } from "remeda";
import { z } from "zod";

// The OAuth grants behind "Connected agents" on the AI & MCP page. The
// provider keys grants as grant:{userId}:{grantId}, and every call below uses
// the signed-in user's id from the session, never one from the request, so a
// caller can only ever list or disconnect their own agents.

const OAUTH_CONNECTIONS_PATH = "/api/oauth/connections";
const OAUTH_CONNECTION_REVOKE_PATH = "/api/oauth/connections/revoke";

const revokeConnectionSchema = z.object({ grantId: z.string().min(1) });

type McpConnection = {
  id: string;
  clientName: string | null;
  /** Epoch milliseconds. */
  createdAt: number;
  /** Epoch milliseconds; null when the grant has no expiry. */
  expiresAt: number | null;
};

export async function listMcpConnections(
  oauth: Pick<OAuthHelpers, "listUserGrants" | "lookupClient">,
  userId: string,
): Promise<McpConnection[]> {
  // One page: a person has a handful of agents and a page holds a thousand.
  const { items: grants } = await oauth.listUserGrants(userId);
  const connections = await Promise.all(
    grants.map(async (grant) => {
      const client = await oauth.lookupClient(grant.clientId);
      return {
        id: grant.id,
        // Self-reported at registration, and optional there.
        clientName: client?.clientName?.trim() || null,
        // The provider stores Unix seconds.
        createdAt: grant.createdAt * 1000,
        expiresAt:
          grant.expiresAt === undefined ? null : grant.expiresAt * 1000,
      };
    }),
  );
  return sort(connections, (a, b) => b.createdAt - a.createdAt);
}

export function isOAuthConnectionsPath(pathname: string) {
  return (
    pathname === OAUTH_CONNECTIONS_PATH ||
    pathname === OAUTH_CONNECTION_REVOKE_PATH
  );
}

/**
 * GET lists the signed-in user's connected agents; POST to the revoke path
 * disconnects one, deleting the grant and every access token issued under it
 * so the agent's next call answers 401 and it has to be authorized again.
 */
export async function handleOAuthConnectionsRequest(
  request: Request,
  deps: {
    oauth: Pick<
      OAuthHelpers,
      "listUserGrants" | "lookupClient" | "revokeGrant"
    >;
    /** Whether the request carries this deployment's own Origin. */
    isSameOrigin: boolean;
    resolveUserId: () => Promise<string | null>;
  },
): Promise<Response> {
  const isRevoke =
    new URL(request.url).pathname === OAUTH_CONNECTION_REVOKE_PATH;
  if (request.method !== (isRevoke ? "POST" : "GET")) {
    return new Response("Method not allowed", { status: 405 });
  }
  if (isRevoke && !deps.isSameOrigin) {
    return Response.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const userId = await deps.resolveUserId();
  if (!userId) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }

  if (!isRevoke) {
    return Response.json({
      connections: await listMcpConnections(deps.oauth, userId),
    });
  }

  const body = revokeConnectionSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!body.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  await deps.oauth.revokeGrant(body.data.grantId, userId);
  return Response.json({ ok: true });
}
