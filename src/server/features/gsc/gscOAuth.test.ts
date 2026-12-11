import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  existingGrants: [] as Array<{
    id: string;
    accountId: string;
    refreshToken: string | null;
  }>,
  update: vi.fn(),
  insert: vi.fn(),
  deleteWhere: vi.fn(),
  fetch: vi.fn<typeof fetch>(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/lib/auth", () => ({
  getAuth: () => ({
    $context: Promise.resolve({
      options: { account: { encryptOAuthTokens: false } },
      secretConfig: "secret",
    }),
  }),
}));
vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({ where: () => Promise.resolve(mocks.existingGrants) }),
    }),
    update: () => ({
      set: (values: unknown) => ({
        where: () => {
          mocks.update(values);
          return Promise.resolve();
        },
      }),
    }),
    insert: () => ({
      values: (values: unknown) => {
        mocks.insert(values);
        return Promise.resolve();
      },
    }),
    delete: () => ({
      where: (condition: unknown) => {
        mocks.deleteWhere(condition);
        return Promise.resolve();
      },
    }),
  },
}));
vi.mock("./oauth-config", () => ({
  getGscOAuthClientConfig: () =>
    Promise.resolve({ clientId: "client-id", clientSecret: "client-secret" }),
  hasSelfHostedGscConfig: () => Promise.resolve(true),
}));

import { createGscAuthorizationUrl, handleGscOAuthCallback } from "./gscOAuth";

const ORIGIN = "https://app.example.com";
const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

function base64Url(value: object) {
  return btoa(JSON.stringify(value))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

/** An unsigned ID token: the callback only reads `sub` from a token Google
 *  handed it directly over TLS. */
function idToken(sub: string) {
  return `${base64Url({ alg: "none" })}.${base64Url({ sub })}.sig`;
}

async function startState(
  userId = "u1",
  callbackURL = `${ORIGIN}/p/p1/settings?tab=integrations`,
) {
  const url = new URL(
    await createGscAuthorizationUrl({
      userId,
      callbackURL,
      publicOrigin: ORIGIN,
    }),
  );
  return url.searchParams.get("state") ?? "";
}

async function callback(params: Record<string, string>, userId = "u1") {
  const url = new URL(`${ORIGIN}/api/gsc/oauth/callback`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  const response = await handleGscOAuthCallback({
    request: new Request(url),
    userId,
    publicOrigin: ORIGIN,
  });
  return response.headers.get("Location");
}

function tokenResponse(body: Record<string, unknown>) {
  mocks.fetch.mockResolvedValue(Response.json(body));
}

describe("Search Console OAuth", () => {
  beforeEach(() => {
    mocks.existingGrants = [];
    mocks.update.mockReset();
    mocks.insert.mockReset();
    mocks.deleteWhere.mockReset();
    mocks.fetch.mockReset();
    vi.stubGlobal("fetch", mocks.fetch);
  });

  it("asks Google to show its account chooser, so a user can switch accounts", async () => {
    const url = new URL(
      await createGscAuthorizationUrl({
        userId: "u1",
        callbackURL: "/",
        publicOrigin: ORIGIN,
      }),
    );
    expect(url.searchParams.get("prompt")).toBe("select_account consent");
    expect(url.searchParams.get("redirect_uri")).toBe(
      `${ORIGIN}/api/gsc/oauth/callback`,
    );
  });

  it("sends a canceled consent screen back to the page with its reason", async () => {
    const state = await startState();
    expect(await callback({ state, error: "access_denied" })).toBe(
      "/p/p1/settings?tab=integrations&gsc_link_error=access_denied",
    );
  });

  it("rejects a state from another session without trusting its page", async () => {
    const state = await startState("someone-else");
    expect(await callback({ state, code: "c" })).toBe(
      "/?gsc_link_error=state_mismatch",
    );
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("refuses to save a grant whose Search Console box was left unchecked", async () => {
    tokenResponse({
      access_token: "at",
      refresh_token: "rt",
      scope: "openid email profile",
      id_token: idToken("google-a"),
    });
    const state = await startState();

    expect(await callback({ state, code: "c" })).toBe(
      "/p/p1/settings?tab=integrations&gsc_link_error=scope_not_granted",
    );
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("reports a failed code exchange instead of a bare error page", async () => {
    mocks.fetch.mockResolvedValue(new Response("bad", { status: 400 }));
    const state = await startState();
    expect(await callback({ state, code: "c" })).toBe(
      "/p/p1/settings?tab=integrations&gsc_link_error=oauth_failed",
    );
  });

  it("stores a first grant and returns to the page", async () => {
    tokenResponse({
      access_token: "at",
      refresh_token: "rt",
      scope: `openid ${GSC_SCOPE}`,
      id_token: idToken("google-a"),
    });
    const state = await startState();

    expect(await callback({ state, code: "c" })).toBe(
      "/p/p1/settings?tab=integrations",
    );
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u1",
        accountId: "google-a",
        refreshToken: "rt",
      }),
    );
  });

  it.each([
    ["a protocol-relative path", `${ORIGIN}//evil.com/x`],
    ["a backslash path", `${ORIGIN}/\\evil.com`],
    ["a dot segment hiding a double slash", `${ORIGIN}/.//evil.com`],
  ])(
    "never sends the user off-site from %s after connecting",
    async (_label, callbackURL) => {
      tokenResponse({
        access_token: "at",
        refresh_token: "rt",
        scope: GSC_SCOPE,
        id_token: idToken("google-a"),
      });
      const state = await startState("u1", callbackURL);

      expect(await callback({ state, code: "c" })).toBe("/");
    },
  );

  it("replaces the user's grant on an account switch and drops extra rows", async () => {
    mocks.existingGrants = [
      { id: "row-1", accountId: "google-old", refreshToken: "old-rt" },
      { id: "row-2", accountId: "google-older", refreshToken: "older-rt" },
    ];
    // No refresh token in this answer: the old account's must not be reused
    // for the new account.
    tokenResponse({
      access_token: "at",
      scope: GSC_SCOPE,
      id_token: idToken("google-new"),
    });
    const state = await startState();

    await callback({ state, code: "c" });

    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "google-new", refreshToken: null }),
    );
    expect(mocks.deleteWhere).toHaveBeenCalledTimes(1);
  });

  it("keeps the stored refresh token when the same account reconnects without one", async () => {
    mocks.existingGrants = [
      { id: "row-1", accountId: "google-a", refreshToken: "stored-rt" },
    ];
    tokenResponse({
      access_token: "at",
      scope: GSC_SCOPE,
      id_token: idToken("google-a"),
    });
    const state = await startState();

    await callback({ state, code: "c" });

    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ refreshToken: "stored-rt" }),
    );
    expect(mocks.deleteWhere).not.toHaveBeenCalled();
  });
});
