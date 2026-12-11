import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { account } from "@/db/schema";
import { getAuth } from "@/lib/auth";
import { GSC_OAUTH_PROVIDER_ID } from "@/shared/gsc";
import { getGscOAuthClientConfig } from "./oauth-config";

/**
 * Reads, and when needed refreshes, a user's stored Search Console grant.
 *
 * Grants are rows in Better Auth's `account` table (providerId
 * google-search-console). Better Auth's generic-oauth plugin used to refresh
 * them through auth.api.getAccessToken; we own the link flow (gscOAuth.ts) and
 * now the refresh too, so no Better Auth OAuth route exists for these grants.
 * Rows written by the plugin, by gscOAuth.ts, or by any earlier version read
 * the same way: tokens are encrypted exactly as Better Auth's setTokenUtil
 * does (same secret, same cipher, same encryptOAuthTokens gate), and a value
 * that does not look encrypted is read as plaintext, as Better Auth does.
 */

export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
// Google's token endpoint answers in well under a second; past this it is down.
export const GOOGLE_TOKEN_TIMEOUT_MS = 10_000;
// Refresh a little early: the token then backs Search Console calls that can
// take up to a minute.
const EXPIRY_SKEW_MS = 60_000;
// Google issues one-hour access tokens; used when a response omits expires_in.
const DEFAULT_EXPIRES_IN_SECONDS = 3600;

const refreshResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().optional(),
  refresh_token: z.string().optional(),
  scope: z.string().optional(),
  id_token: z.string().optional(),
});

const refreshErrorSchema = z.object({ error: z.string() });

type GscAccessTokenResult =
  | { ok: true; accessToken: string }
  /** The grant is gone, revoked or unreadable: only reconnecting fixes it. */
  | { ok: false; reason: "revoked"; detail: string }
  /** Google or the deployment failed; the grant itself may be fine. */
  | { ok: false; reason: "unavailable"; timedOut: boolean; detail: string };

async function getTokenCrypto() {
  const ctx = await getAuth().$context;
  const enabled = Boolean(ctx.options.account?.encryptOAuthTokens);
  return {
    encrypt: (value: string) =>
      enabled
        ? symmetricEncrypt({ key: ctx.secretConfig, data: value })
        : Promise.resolve(value),
    decrypt: (value: string) =>
      enabled && looksEncrypted(value)
        ? symmetricDecrypt({ key: ctx.secretConfig, data: value })
        : Promise.resolve(value),
  };
}

/** Better Auth's own test: a versioned envelope or bare hex ciphertext. */
function looksEncrypted(value: string) {
  if (value.startsWith("$ba$")) return true;
  return value.length % 2 === 0 && /^[0-9a-f]+$/i.test(value);
}

/** Encrypt a token for the `account` table the way Better Auth would. */
export async function encryptGrantToken(value: string) {
  return (await getTokenCrypto()).encrypt(value);
}

async function findGrant(userId: string) {
  // One grant per user (gscOAuth.ts collapses extras on reconnect). Rows the
  // old plugin link flow left behind are read oldest first, the row Better
  // Auth's getAccessToken served.
  const [grant] = await db
    .select({
      id: account.id,
      accessToken: account.accessToken,
      refreshToken: account.refreshToken,
      accessTokenExpiresAt: account.accessTokenExpiresAt,
    })
    .from(account)
    .where(
      and(
        eq(account.userId, userId),
        eq(account.providerId, GSC_OAUTH_PROVIDER_ID),
      ),
    )
    .orderBy(asc(account.createdAt))
    .limit(1);
  return grant;
}

type RefreshResult =
  | { ok: true; tokens: z.infer<typeof refreshResponseSchema> }
  | Extract<GscAccessTokenResult, { ok: false }>;

async function refreshWithGoogle(input: {
  refreshToken: string;
}): Promise<RefreshResult> {
  const config = await getGscOAuthClientConfig();
  if (!config) {
    return {
      ok: false,
      reason: "unavailable",
      timedOut: false,
      detail: "Search Console OAuth client is not configured",
    };
  }

  let response: Response;
  try {
    response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: input.refreshToken,
        client_id: config.clientId,
        client_secret: config.clientSecret,
      }),
      signal: AbortSignal.timeout(GOOGLE_TOKEN_TIMEOUT_MS),
    });
  } catch (error) {
    return {
      ok: false,
      reason: "unavailable",
      timedOut: error instanceof Error && error.name === "TimeoutError",
      detail: error instanceof Error ? error.message : "token request failed",
    };
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const code = refreshErrorSchema.safeParse(body).data?.error;
    // invalid_grant: the user revoked access, Google expired the refresh
    // token (Testing-mode apps: 7 days), or the password changed. Anything
    // else (invalid_client, 5xx) is the deployment's or Google's fault, and
    // must not read as a dead grant: the site picker unlinks dead grants.
    return code === "invalid_grant"
      ? { ok: false, reason: "revoked", detail: code }
      : {
          ok: false,
          reason: "unavailable",
          timedOut: false,
          detail: `token endpoint answered ${response.status}${code ? ` (${code})` : ""}`,
        };
  }

  const tokens = refreshResponseSchema.safeParse(body);
  if (!tokens.success) {
    return {
      ok: false,
      reason: "unavailable",
      timedOut: false,
      detail: "token endpoint returned no access token",
    };
  }
  return { ok: true, tokens: tokens.data };
}

/**
 * A valid access token for the user's Search Console grant, refreshing (and
 * storing) a new one when the stored token is expired or about to expire.
 */
export async function getGscAccessToken(
  userId: string,
): Promise<GscAccessTokenResult> {
  const grant = await findGrant(userId);
  if (!grant) {
    return { ok: false, reason: "revoked", detail: "no Search Console grant" };
  }

  const tokenCrypto = await getTokenCrypto();
  const expiresAt = grant.accessTokenExpiresAt?.getTime();
  const fresh =
    grant.accessToken &&
    (expiresAt === undefined || expiresAt - Date.now() > EXPIRY_SKEW_MS);

  let accessToken: string | undefined;
  let refreshToken: string | undefined;
  try {
    if (fresh && grant.accessToken) {
      accessToken = await tokenCrypto.decrypt(grant.accessToken);
    } else if (grant.refreshToken) {
      refreshToken = await tokenCrypto.decrypt(grant.refreshToken);
    }
  } catch (error) {
    // A stored token that no longer decrypts (BETTER_AUTH_SECRET changed) can
    // only be fixed by reconnecting.
    return {
      ok: false,
      reason: "revoked",
      detail: error instanceof Error ? error.message : "unreadable grant",
    };
  }
  if (accessToken !== undefined) return { ok: true, accessToken };
  if (refreshToken === undefined) {
    return { ok: false, reason: "revoked", detail: "no refresh token" };
  }

  let refreshed: RefreshResult;
  try {
    refreshed = await refreshWithGoogle({ refreshToken });
  } catch (error) {
    // Config reads and the like are deployment faults, never a dead grant.
    return {
      ok: false,
      reason: "unavailable",
      timedOut: false,
      detail: error instanceof Error ? error.message : "token refresh failed",
    };
  }
  if (!refreshed.ok) return refreshed;

  const { tokens } = refreshed;
  try {
    await db
      .update(account)
      .set({
        accessToken: await tokenCrypto.encrypt(tokens.access_token),
        accessTokenExpiresAt: new Date(
          Date.now() +
            (tokens.expires_in ?? DEFAULT_EXPIRES_IN_SECONDS) * 1_000,
        ),
        // Google normally keeps the refresh token and omits it here.
        ...(tokens.refresh_token
          ? { refreshToken: await tokenCrypto.encrypt(tokens.refresh_token) }
          : {}),
        ...(tokens.id_token
          ? { idToken: await tokenCrypto.encrypt(tokens.id_token) }
          : {}),
        ...(tokens.scope
          ? { scope: tokens.scope.trim().split(/\s+/).join(",") }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(account.id, grant.id));
  } catch (error) {
    // The refresh worked; failing to cache it must not cost the connection.
    console.warn("gsc.grant-token-store-failed", {
      grantId: grant.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
  return { ok: true, accessToken: tokens.access_token };
}
