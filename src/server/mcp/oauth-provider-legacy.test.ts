import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  createOpenSeoOAuthProvider,
  type OpenSeoOAuthEnv,
} from "./oauth-provider";

const BASE = "https://app.echoseo.example";
const RESOURCE = `${BASE}/mcp`;
const CLIENT_ID = "rnbOb37hDsSuSl5m";
const USER_ID = "user-v04";
const GRANT_ID = "3Z_ouikiV66OYW-e";
const FIXTURE_TIME = 1_796_923_212_001;

// Real OAUTH_KV values produced with workers-oauth-provider 0.4.0: a DCR
// client and a grant that had already been refreshed once (so both current
// and previous refresh-token IDs/wrapped keys are present). They have no 1.x
// metadata, as expected for rows written before its indexed-grant format.
const LEGACY_CLIENT = {
  clientId: CLIENT_ID,
  redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
  clientName: "Claude",
  grantTypes: ["authorization_code", "refresh_token"],
  responseTypes: ["code"],
  registrationDate: 1_796_923_212,
  tokenEndpointAuthMethod: "client_secret_post",
  clientSecret:
    "d8fa444e0ff3feefdeee9f6a4eb3958cb2e61cc9f91760e3e3a70e5ea46d4a60",
};
const LEGACY_GRANT = {
  id: GRANT_ID,
  clientId: CLIENT_ID,
  userId: USER_ID,
  scope: ["offline_access", "mcp"],
  metadata: { clientId: CLIENT_ID, organizationId: "org-v04" },
  encryptedProps:
    "5HdjGru0WQngJAhewje5WswK4MGnqn5//W1mUwipLrX3waSNURTlZQdkZXTF4o2V9mUdG8/qX6MWv0mPKxWDVkViHFqsH7+3cUKqXrqwyPbxZ+UJPo5vYeCMYIedLP/dnjHyqBRf50Fdgfz843A4g3mX6bFszLofYW5FxKQSp5LZTAuVNbThMYKMcjl048XZFdJ2FMi4L84285552MsLawNpK4lskXiHI0mgiAjTEnZGjRKEjEbOU5JvqD/TFfFQKXFZCVi5H0c7gdRT2gn4d9y91cJo0cKsjb7b0zdZ/UGmXPtEriUkO6FU6uQjmjy1evtaxiEeR27R//OSNlKrnAr1C/+/h7Y6VoeiKlKaQs035bd4mpHfrA==",
  createdAt: 1_796_923_212,
  resource: RESOURCE,
  refreshTokenId:
    "b21278972869f73f4fb55829c5a17685ca36a9d473639120f90c5a922e1328f8",
  refreshTokenWrappedKey:
    "4IpXvfPN1WPHTrKGo6tnWjJ2rqmm69i01Pb/cIcCtQXBUGxMKexaUg==",
  expiresAt: 1_799_515_212,
  previousRefreshTokenId:
    "f13e4ceeacd29bc7385227bc1fd9be0cb513c4ed4cc4cca85ecdc205ad412e12",
  previousRefreshTokenWrappedKey:
    "b/7eZX8pA1nk/n96AdhF2e2t7eH7KVrfWXAzTKvhFqcrKsNezqA41Q==",
};
const LEGACY_REFRESH_TOKEN =
  "user-v04:3Z_ouikiV66OYW-e:nvc_Bhd_tyiC3AIhWXuzYAGu2gZyH5Q9";
const LEGACY_ACCESS_TOKEN =
  "user-v04:3Z_ouikiV66OYW-e:kA_YZbgUgiuYdUws8osA6aobPIb37B_P";
const LEGACY_ACCESS_TOKEN_RECORD = {
  id: "4fc8df6ae4733a947eeb9a3e8d416ebef8639ff554ef58d3ced194de5aa8980e",
  grantId: GRANT_ID,
  userId: USER_ID,
  createdAt: 1_796_923_212,
  expiresAt: 1_797_009_612,
  audience: RESOURCE,
  scope: ["offline_access", "mcp"],
  wrappedEncryptionKey:
    "UjznrLVE6yE/jDh0cRqQzp8Z5PeBnFQliZ1m/Gh4u2tWAP7HPQXnQQ==",
  grant: {
    clientId: CLIENT_ID,
    scope: ["offline_access", "mcp"],
    encryptedProps:
      "fYv3oORIi0wHPjsRntsVcHtbs0fTpE1IPM4JzKtMRe6UsXR4uopqHNDrVqZinFtvO9p+rpuXN9DMhsbi3IvjiNHffD0rTNNjJKcoo6UkXV42vIBTuuRhpZihkiwMwPP+v73wsBue3kC1hGA8vh8jlAPUIQaaqgsB/Z4/jD2Yus4eB9pHCOo4XeiYRIgaXPU/4E+rOZga28SNqJVH4RTT/AGD++Ghc/TJpkPzNk1fspQE95bpCuunYT1xLICtWf3Ba8WMSl1WHsqKvPRaVyFo8OB6AKZl0NuZN+I97LzE8Z0kKoRagNKe1a/s0gEI9eVln9bcGvSX93t4yrvbtU6F9UHSOU7xvjDLTX79URWcKCmhxIuBrvFAuQ==",
  },
};

vi.mock("cloudflare:workers", () => ({
  waitUntil: (promise: Promise<unknown>) => void promise,
  // oxlint-disable-next-line typescript/no-extraneous-class -- runtime shim
  WorkerEntrypoint: class {},
  env: {},
}));
vi.mock("@/lib/auth", () => ({
  getHostedBaseUrl: () => BASE,
}));
vi.mock("@/middleware/ensure-user/hosted", () => ({
  resolveHostedContext: () =>
    Promise.resolve({
      userId: USER_ID,
      userEmail: "v04@example.com",
      organizationId: "org-v04",
    }),
}));
vi.mock("@/server/mcp/transport", () => ({
  handleAuthenticatedOpenSeoMcpRequest: (_request: Request, props: unknown) =>
    Promise.resolve(Response.json({ props })),
}));

function createKv() {
  const entries = new Map<string, { value: string; expiration?: number }>();
  entries.set(`client:${CLIENT_ID}`, { value: JSON.stringify(LEGACY_CLIENT) });
  entries.set(`grant:${USER_ID}:${GRANT_ID}`, {
    value: JSON.stringify(LEGACY_GRANT),
    expiration: LEGACY_GRANT.expiresAt,
  });
  entries.set(`token:${USER_ID}:${GRANT_ID}:${LEGACY_ACCESS_TOKEN_RECORD.id}`, {
    value: JSON.stringify(LEGACY_ACCESS_TOKEN_RECORD),
    expiration: 1_797_009_612,
  });

  return {
    async get(key: string, options?: string | { type?: string }) {
      const entry = entries.get(key);
      if (!entry) return null;
      const wantsJson =
        options === "json" ||
        (typeof options === "object" && options.type === "json");
      return wantsJson ? (JSON.parse(entry.value) as unknown) : entry.value;
    },
    async put(key: string, value: string, options?: { expiration?: number }) {
      entries.set(key, { value, expiration: options?.expiration });
    },
    async delete(key: string) {
      entries.delete(key);
    },
    async list({
      prefix = "",
      cursor,
    }: { prefix?: string; cursor?: string } = {}) {
      const names = [...entries.keys()].filter((key) => key.startsWith(prefix));
      const start = cursor ? Number(cursor) : 0;
      const page = names.slice(start, start + 1000);
      return {
        keys: page.map((name) => ({ name })),
        list_complete: start + page.length >= names.length,
        ...(start + page.length < names.length
          ? { cursor: String(start + page.length) }
          : {}),
      };
    },
  };
}

const ctx: ExecutionContext = {
  waitUntil() {},
  passThroughOnException() {},
  props: {},
};

type OAuthProviderHandler = {
  fetch(
    request: Request,
    env: OpenSeoOAuthEnv,
    ctx: ExecutionContext,
  ): Promise<Response>;
};

function tokenRequest(
  provider: OAuthProviderHandler,
  env: OpenSeoOAuthEnv,
  refreshToken: string,
) {
  return provider.fetch(
    new Request(`${BASE}/api/auth/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: CLIENT_ID,
        client_secret: "Kbd3HwRrAMyruxe2S7qS4aCHKOw8ImMy",
        resource: RESOURCE,
      }).toString(),
    }),
    env,
    ctx,
  );
}

describe("workers-oauth-provider 0.4 stored-data compatibility", () => {
  beforeEach(() => vi.useFakeTimers({ now: FIXTURE_TIME }));
  afterEach(() => vi.useRealTimers());

  it("refreshes and serves a pre-upgrade grant without reauthorization", async () => {
    const provider = createOpenSeoOAuthProvider(() => new Response("app"));
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test KV implements the provider's exercised methods
    const env = { OAUTH_KV: createKv() } as unknown as OpenSeoOAuthEnv;

    const existingAccessResponse = await provider.fetch(
      new Request(RESOURCE, {
        method: "POST",
        headers: { Authorization: `Bearer ${LEGACY_ACCESS_TOKEN}` },
      }),
      env,
      ctx,
    );
    expect(existingAccessResponse.status).toBe(200);
    expect(await existingAccessResponse.json()).toMatchObject({
      props: {
        openSeoAuth: {
          userId: USER_ID,
          organizationId: "org-v04",
          audience: RESOURCE,
        },
      },
    });

    // The legacy grant has its original resource, refresh-token fields,
    // wrapped AES key, and encrypted props. 1.x must validate and rotate it.
    const refreshedResponse = await tokenRequest(
      provider,
      env,
      LEGACY_REFRESH_TOKEN,
    );
    expect(refreshedResponse.status).toBe(200);
    const refreshed = z
      .object({
        access_token: z.string(),
        refresh_token: z.string(),
        resource: z.string(),
      })
      .parse(await refreshedResponse.json());
    expect(refreshed.resource).toBe(RESOURCE);
    expect(refreshed.refresh_token).not.toBe(LEGACY_REFRESH_TOKEN);

    // The 1.x-issued access token still unwraps the old grant props and reaches
    // the MCP handler with the original user, workspace, and audience.
    const mcpResponse = await provider.fetch(
      new Request(RESOURCE, {
        method: "POST",
        headers: { Authorization: `Bearer ${refreshed.access_token}` },
      }),
      env,
      ctx,
    );
    expect(mcpResponse.status).toBe(200);
    expect(await mcpResponse.json()).toMatchObject({
      props: {
        openSeoAuth: {
          userId: USER_ID,
          organizationId: "org-v04",
          audience: RESOURCE,
        },
      },
    });
  });
});
