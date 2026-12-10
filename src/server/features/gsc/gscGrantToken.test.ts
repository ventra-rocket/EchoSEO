import { symmetricDecrypt } from "better-auth/crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "s".repeat(32);

type StoredGrant = {
  id: string;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: Date | null;
};

const mocks = vi.hoisted(() => ({
  grants: [] as StoredGrant[],
  update: vi.fn<(values: Record<string, unknown>) => void>(),
  fetch: vi.fn<typeof fetch>(),
  config:
    vi.fn<() => Promise<{ clientId: string; clientSecret: string } | null>>(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/lib/auth", () => ({
  getAuth: () => ({
    $context: Promise.resolve({
      options: { account: { encryptOAuthTokens: true } },
      secretConfig: "s".repeat(32),
    }),
  }),
}));
vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          orderBy: () => ({
            limit: () => Promise.resolve(mocks.grants.slice(0, 1)),
          }),
        }),
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: () => {
          mocks.update(values);
          return Promise.resolve();
        },
      }),
    }),
  },
}));
vi.mock("./oauth-config", () => ({
  getGscOAuthClientConfig: () => mocks.config(),
}));

import { getGscAccessToken } from "./gscGrantToken";

// Written by better-auth 1.6.35's symmetricEncrypt with SECRET (the
// genericOAuth plugin's storage format before the 1.7 upgrade), so a grant
// linked before the upgrade must keep refreshing without a reconnect.
const LEGACY_REFRESH_TOKEN =
  "9d80feb255bc38c22a224e53c5052782a3069b95b9ed5af714fdecf5c9de6cc62238527c2c880f1e3fc18fbb1e9a21fef0576485fb309532845b1437d7e261";
const LEGACY_ACCESS_TOKEN =
  "bf975cafc0d87d0867c703bf706b8bef09647ca90b2fb64ce117f45f9594289fe6811666dcae5d9001ddce4d789ed51b29306196e3977bffc666c0a3f2d2e69c";

function legacyGrant(overrides: Partial<StoredGrant> = {}): StoredGrant {
  return {
    id: "row-1",
    accessToken: LEGACY_ACCESS_TOKEN,
    refreshToken: LEGACY_REFRESH_TOKEN,
    accessTokenExpiresAt: new Date(Date.now() - 60_000),
    ...overrides,
  };
}

function storedValues() {
  expect(mocks.update).toHaveBeenCalledTimes(1);
  return mocks.update.mock.calls[0][0];
}

describe("getGscAccessToken", () => {
  beforeEach(() => {
    mocks.grants = [];
    mocks.update.mockReset();
    mocks.fetch.mockReset();
    mocks.config.mockReset();
    mocks.config.mockResolvedValue({
      clientId: "client-id",
      clientSecret: "client-secret",
    });
    vi.stubGlobal("fetch", mocks.fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refreshes a grant stored before the upgrade and keeps its refresh token", async () => {
    mocks.grants = [legacyGrant()];
    mocks.fetch.mockResolvedValue(
      Response.json({ access_token: "ya29.new", expires_in: 3599 }),
    );

    const result = await getGscAccessToken("u1");

    expect(result).toEqual({ ok: true, accessToken: "ya29.new" });
    const [url, init] = mocks.fetch.mock.calls[0];
    expect(url).toBe("https://oauth2.googleapis.com/token");
    if (!(init?.body instanceof URLSearchParams)) {
      throw new Error("Expected a form-encoded token refresh request");
    }
    expect(Object.fromEntries(init.body)).toEqual({
      grant_type: "refresh_token",
      refresh_token: "1//legacy-refresh-token",
      client_id: "client-id",
      client_secret: "client-secret",
    });

    const stored = storedValues();
    // Encrypted at rest, readable by Better Auth's own decrypt.
    expect(stored.accessToken).not.toBe("ya29.new");
    await expect(
      symmetricDecrypt({ key: SECRET, data: String(stored.accessToken) }),
    ).resolves.toBe("ya29.new");
    expect(stored).not.toHaveProperty("refreshToken");
    if (!(stored.accessTokenExpiresAt instanceof Date)) {
      throw new Error("Expected a refreshed access-token expiry");
    }
    expect(stored.accessTokenExpiresAt.getTime() - Date.now()).toBeGreaterThan(
      3_500_000,
    );
  });

  it("stores a rotated refresh token encrypted", async () => {
    mocks.grants = [legacyGrant()];
    mocks.fetch.mockResolvedValue(
      Response.json({ access_token: "ya29.new", refresh_token: "1//rotated" }),
    );

    await getGscAccessToken("u1");

    const stored = storedValues();
    await expect(
      symmetricDecrypt({ key: SECRET, data: String(stored.refreshToken) }),
    ).resolves.toBe("1//rotated");
  });

  it("serves a still-valid stored token without calling Google", async () => {
    mocks.grants = [
      legacyGrant({ accessTokenExpiresAt: new Date(Date.now() + 600_000) }),
    ];

    await expect(getGscAccessToken("u1")).resolves.toEqual({
      ok: true,
      accessToken: "ya29.legacy-access-token",
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("refreshes a token about to expire before a long Search Console call", async () => {
    mocks.grants = [
      legacyGrant({ accessTokenExpiresAt: new Date(Date.now() + 30_000) }),
    ];
    mocks.fetch.mockResolvedValue(Response.json({ access_token: "ya29.new" }));

    await expect(getGscAccessToken("u1")).resolves.toEqual({
      ok: true,
      accessToken: "ya29.new",
    });
  });

  it("treats invalid_grant as a revoked grant", async () => {
    mocks.grants = [legacyGrant()];
    mocks.fetch.mockResolvedValue(
      Response.json({ error: "invalid_grant" }, { status: 400 }),
    );

    await expect(getGscAccessToken("u1")).resolves.toMatchObject({
      ok: false,
      reason: "revoked",
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("never reports a Google or configuration failure as a revoked grant", async () => {
    mocks.grants = [legacyGrant()];
    for (const response of [
      Response.json({ error: "backend_error" }, { status: 503 }),
      Response.json({ error: "invalid_client" }, { status: 401 }),
      new Response("<html>", { status: 502 }),
    ]) {
      mocks.fetch.mockResolvedValueOnce(response);
      await expect(getGscAccessToken("u1")).resolves.toMatchObject({
        ok: false,
        reason: "unavailable",
        timedOut: false,
      });
    }
  });

  it("keeps a working connection when storing the refreshed token fails", async () => {
    mocks.grants = [legacyGrant()];
    mocks.fetch.mockResolvedValue(
      Response.json({ access_token: "ya29.fresh", expires_in: 3600 }),
    );
    mocks.update.mockImplementationOnce(() => {
      throw new Error("D1_ERROR: network connection lost");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(getGscAccessToken("u1")).resolves.toEqual({
      ok: true,
      accessToken: "ya29.fresh",
    });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("reports an unreadable OAuth client config as an outage, not a revoked grant", async () => {
    mocks.grants = [legacyGrant()];
    mocks.config.mockRejectedValue(new Error("secret store unavailable"));

    await expect(getGscAccessToken("u1")).resolves.toMatchObject({
      ok: false,
      reason: "unavailable",
    });
  });

  it("reports a token endpoint timeout as an outage", async () => {
    mocks.grants = [legacyGrant()];
    mocks.fetch.mockRejectedValue(new DOMException("slow", "TimeoutError"));

    await expect(getGscAccessToken("u1")).resolves.toMatchObject({
      ok: false,
      reason: "unavailable",
      timedOut: true,
    });
  });

  it("reports a missing grant, or an expired one with no refresh token, as revoked", async () => {
    await expect(getGscAccessToken("u1")).resolves.toMatchObject({
      reason: "revoked",
    });

    mocks.grants = [legacyGrant({ refreshToken: null })];
    await expect(getGscAccessToken("u1")).resolves.toMatchObject({
      reason: "revoked",
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("treats a grant that no longer decrypts as revoked", async () => {
    // Encrypted under a different BETTER_AUTH_SECRET.
    mocks.grants = [legacyGrant({ refreshToken: "ab".repeat(48) })];

    await expect(getGscAccessToken("u1")).resolves.toMatchObject({
      reason: "revoked",
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
