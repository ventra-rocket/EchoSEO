import type { GrantSummary } from "@cloudflare/workers-oauth-provider";
import { describe, expect, it, vi } from "vitest";
import {
  handleOAuthConnectionsRequest,
  listMcpConnections,
} from "./oauth-connections";

function grant(overrides: Partial<GrantSummary>): GrantSummary {
  return {
    id: "grant",
    clientId: "client",
    userId: "user_1",
    scope: ["mcp"],
    metadata: {},
    createdAt: 1_700_000_000,
    ...overrides,
  };
}

describe("listMcpConnections", () => {
  it("lists the user's grants newest first with the client's registered name", async () => {
    const oauth = {
      listUserGrants: vi.fn().mockResolvedValue({
        items: [
          grant({ id: "old", clientId: "claude", createdAt: 100 }),
          grant({
            id: "new",
            clientId: "unnamed",
            createdAt: 200,
            expiresAt: 300,
          }),
        ],
      }),
      lookupClient: vi.fn(async (clientId: string) =>
        clientId === "claude"
          ? {
              clientId,
              clientName: "Claude",
              redirectUris: [],
              tokenEndpointAuthMethod: "none",
            }
          : null,
      ),
    };

    const connections = await listMcpConnections(oauth, "user_1");

    expect(oauth.listUserGrants).toHaveBeenCalledWith("user_1");
    expect(connections).toEqual([
      { id: "new", clientName: null, createdAt: 200_000, expiresAt: 300_000 },
      { id: "old", clientName: "Claude", createdAt: 100_000, expiresAt: null },
    ]);
  });
});

function revokeRequest(body: unknown) {
  return new Request("https://app.echoseo.test/api/oauth/connections/revoke", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("handleOAuthConnectionsRequest", () => {
  function deps(overrides: { isSameOrigin?: boolean; userId?: string | null }) {
    return {
      oauth: {
        listUserGrants: vi.fn().mockResolvedValue({ items: [] }),
        lookupClient: vi.fn(),
        revokeGrant: vi.fn().mockResolvedValue(undefined),
      },
      isSameOrigin: overrides.isSameOrigin ?? true,
      resolveUserId: vi
        .fn()
        .mockResolvedValue(
          overrides.userId === undefined ? "user_1" : overrides.userId,
        ),
    };
  }

  it("disconnects under the session user, whatever user id the body names", async () => {
    const d = deps({});

    const response = await handleOAuthConnectionsRequest(
      revokeRequest({ grantId: "grant_1", userId: "user_2" }),
      d,
    );

    expect(response.status).toBe(200);
    expect(d.oauth.revokeGrant).toHaveBeenCalledWith("grant_1", "user_1");
  });

  it("refuses a cross-site disconnect before resolving the session", async () => {
    const d = deps({ isSameOrigin: false });

    const response = await handleOAuthConnectionsRequest(
      revokeRequest({ grantId: "grant_1" }),
      d,
    );

    expect(response.status).toBe(403);
    expect(d.resolveUserId).not.toHaveBeenCalled();
    expect(d.oauth.revokeGrant).not.toHaveBeenCalled();
  });

  it("requires a signed-in user to list or disconnect", async () => {
    const d = deps({ userId: null });

    const list = await handleOAuthConnectionsRequest(
      new Request("https://app.echoseo.test/api/oauth/connections"),
      d,
    );
    const revoke = await handleOAuthConnectionsRequest(
      revokeRequest({ grantId: "grant_1" }),
      d,
    );

    expect([list.status, revoke.status]).toEqual([401, 401]);
    expect(d.oauth.listUserGrants).not.toHaveBeenCalled();
    expect(d.oauth.revokeGrant).not.toHaveBeenCalled();
  });

  it("does not disconnect through a GET", async () => {
    const d = deps({});

    const response = await handleOAuthConnectionsRequest(
      new Request(
        "https://app.echoseo.test/api/oauth/connections/revoke?grantId=grant_1",
      ),
      d,
    );

    expect(response.status).toBe(405);
    expect(d.oauth.revokeGrant).not.toHaveBeenCalled();
  });
});
