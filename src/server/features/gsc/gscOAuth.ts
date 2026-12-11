import { symmetricEncrypt } from "better-auth/crypto";
import { and, eq, inArray } from "drizzle-orm";
import { decodeJwt } from "jose";
import { z } from "zod";
import { db } from "@/db";
import { account } from "@/db/schema";
import { getAuth } from "@/lib/auth";
import { AppError } from "@/server/lib/errors";
import {
  GSC_DATA_SCOPE,
  GSC_LINK_ERROR_PARAM,
  GSC_OAUTH_PROVIDER_ID,
  GSC_OAUTH_SCOPES,
  type GscLinkErrorCode,
} from "@/shared/gsc";
import {
  getGscOAuthClientConfig,
  hasSelfHostedGscConfig,
} from "./oauth-config";

/**
 * The Search Console grant is linked here, in every auth mode, rather than
 * through Better Auth's generic-oauth link flow. Better Auth treats a linked
 * provider account as a login identity: it refuses to link one Google account
 * to a second EchoSEO user (an agency and its client, or two members of one
 * workspace, connecting the same Google account), and it would let whoever
 * controls that Google account sign in as the user who linked it. Grants still
 * live in the Better Auth `account` table, encrypted with its secret, so
 * auth.api.getAccessToken can refresh them — one grant per EchoSEO user.
 */

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
// Google's token endpoint answers in well under a second; past this it is down.
const TOKEN_TIMEOUT_MS = 10_000;
const CALLBACK_PATH = "/api/gsc/oauth/callback";

const oauthStateSchema = z.object({
  userId: z.string().min(1),
  callbackPath: z.string().min(1),
  exp: z.number().int(),
});

const googleTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().optional(),
  refresh_token: z.string().optional(),
  scope: z.string().optional(),
  id_token: z.string().optional(),
  token_type: z.string().optional(),
});

const googleIdTokenSchema = z.object({
  sub: z.string().min(1),
});

type GoogleTokenResponse = z.infer<typeof googleTokenResponseSchema>;
type OAuthState = z.infer<typeof oauthStateSchema>;

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function base64UrlToBytes(value: string) {
  const padded = `${value}${"=".repeat((4 - (value.length % 4)) % 4)}`;
  const binary = atob(padded.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function getStateKey(clientSecret: string) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`openseo:gsc:${clientSecret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** A same-origin path safe to send as a relative `Location`. A path starting
 *  with `//` (or `/\`, which browsers read the same way) is protocol-relative:
 *  the browser would leave our origin for whatever host follows. Dot segments
 *  are resolved first, so `/.//evil.com` can't reintroduce one. */
function toRelativeLocation(url: URL): string {
  if (/^\/[/\\]/.test(url.pathname)) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

function getSafeCallbackPath(callbackURL: string, publicOrigin: string) {
  try {
    const url = new URL(callbackURL, publicOrigin);
    if (url.origin !== publicOrigin) return "/";
    return toRelativeLocation(url);
  } catch {
    return "/";
  }
}

/** A 303 to `path` resolved as a same-origin relative Location: the browser
 *  resolves it against the real request origin, so the final hop never trusts
 *  x-forwarded-host, and a protocol-relative path can't leave the site. */
function relativeRedirect(path: string, linkError?: GscLinkErrorCode) {
  const url = new URL(path, "https://placeholder.invalid");
  if (linkError) url.searchParams.set(GSC_LINK_ERROR_PARAM, linkError);
  return new Response(null, {
    status: 303,
    headers: { Location: toRelativeLocation(url) },
  });
}

async function createState(input: {
  clientSecret: string;
  userId: string;
  callbackURL: string;
  publicOrigin: string;
}) {
  const payload = bytesToBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        userId: input.userId,
        callbackPath: getSafeCallbackPath(
          input.callbackURL,
          input.publicOrigin,
        ),
        exp: Date.now() + 10 * 60 * 1_000,
      }),
    ),
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    await getStateKey(input.clientSecret),
    new TextEncoder().encode(payload),
  );
  return `${payload}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

/** The signed state, or null when it is missing, forged, malformed or expired. */
async function verifyState(
  state: string | null,
  clientSecret: string,
): Promise<OAuthState | null> {
  const [payload, signature] = state?.split(".") ?? [];
  if (!payload || !signature) return null;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await getStateKey(clientSecret),
      base64UrlToBytes(signature),
      new TextEncoder().encode(payload),
    );
    if (!ok) return null;
    const parsed = oauthStateSchema.safeParse(
      JSON.parse(new TextDecoder().decode(base64UrlToBytes(payload))),
    );
    if (!parsed.success || parsed.data.exp < Date.now()) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function getRedirectUri(publicOrigin: string) {
  return `${publicOrigin}${CALLBACK_PATH}`;
}

/** Google's token endpoint; null when it rejects the code or doesn't answer. */
async function exchangeCode(input: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<GoogleTokenResponse | null> {
  try {
    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: input.code,
        client_id: input.clientId,
        client_secret: input.clientSecret,
        redirect_uri: input.redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return googleTokenResponseSchema.parse(await response.json());
  } catch (error) {
    console.warn("[gsc-oauth] code exchange failed", error);
    return null;
  }
}

/**
 * Store the user's one Search Console grant. Reconnecting — with the same
 * Google account or a different one — replaces it rather than adding a second
 * row: getAccessToken serves the first grant it finds, so a second row would
 * leave a user who switched accounts silently reading the old account. Rows
 * the previous Better Auth link flow piled up are collapsed here too.
 */
async function upsertGrant(input: {
  userId: string;
  googleAccountId: string;
  tokens: GoogleTokenResponse;
}) {
  // Encrypt tokens at rest exactly the way Better Auth's setTokenUtil does
  // (same key from BETTER_AUTH_SECRET, same crypto, same encryptOAuthTokens
  // gate), so getAccessToken decrypts them on read — and so flipping the flag
  // can never desync the write and read paths.
  const ctx = await getAuth().$context;
  const encrypt = (value: string) =>
    ctx.options.account?.encryptOAuthTokens
      ? symmetricEncrypt({ key: ctx.secretConfig, data: value })
      : value;

  const [current, ...stale] = await db
    .select({
      id: account.id,
      accountId: account.accountId,
      refreshToken: account.refreshToken,
    })
    .from(account)
    .where(
      and(
        eq(account.userId, input.userId),
        eq(account.providerId, GSC_OAUTH_PROVIDER_ID),
      ),
    );

  const accountValues = {
    accountId: input.googleAccountId,
    providerId: GSC_OAUTH_PROVIDER_ID,
    userId: input.userId,
    accessToken: await encrypt(input.tokens.access_token),
    // Google may omit the refresh token on a repeat consent for the same
    // account; the stored (already-encrypted) one still belongs to it. Never
    // carry it over to a different Google account.
    refreshToken: input.tokens.refresh_token
      ? await encrypt(input.tokens.refresh_token)
      : current?.accountId === input.googleAccountId
        ? current.refreshToken
        : null,
    idToken: input.tokens.id_token
      ? await encrypt(input.tokens.id_token)
      : null,
    accessTokenExpiresAt: new Date(
      Date.now() + (input.tokens.expires_in ?? 3600) * 1_000,
    ),
    refreshTokenExpiresAt: null,
    scope: input.tokens.scope
      ? input.tokens.scope.trim().split(/\s+/).join(",")
      : GSC_OAUTH_SCOPES.join(","),
    password: null,
  };

  if (current) {
    await db
      .update(account)
      .set({ ...accountValues, updatedAt: new Date() })
      .where(eq(account.id, current.id));
  } else {
    await db.insert(account).values({
      id: crypto.randomUUID(),
      ...accountValues,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  if (stale.length > 0) {
    await db.delete(account).where(
      inArray(
        account.id,
        stale.map((row) => row.id),
      ),
    );
  }
}

export async function createGscAuthorizationUrl(input: {
  userId: string;
  callbackURL: string;
  publicOrigin: string;
}) {
  const config = await getGscOAuthClientConfig();
  if (!config || !(await hasSelfHostedGscConfig())) {
    throw new AppError(
      "AUTH_CONFIG_MISSING",
      "Search Console is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and BETTER_AUTH_SECRET.",
    );
  }

  const state = await createState({
    clientSecret: config.clientSecret,
    userId: input.userId,
    callbackURL: input.callbackURL,
    publicOrigin: input.publicOrigin,
  });
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", getRedirectUri(input.publicOrigin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GSC_OAUTH_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  // select_account: Google otherwise reuses the browser's active Google
  // session, so a user switching to another Google account never gets to
  // choose it. consent: guarantees a refresh token on every connect.
  url.searchParams.set("prompt", "select_account consent");
  url.searchParams.set("state", state);

  return url.toString();
}

/** Back to `path` with the failure for the app to explain (see gscLinkError). */
export function gscLinkErrorRedirect(path: string, code: GscLinkErrorCode) {
  return relativeRedirect(path, code);
}

/**
 * Google's redirect back after the consent screen. Every failure returns the
 * user to the page that started the connect with a reason the app shows, rather
 * than a bare error body or a silent bounce back to an unchanged page.
 */
export async function handleGscOAuthCallback(input: {
  request: Request;
  userId: string;
  publicOrigin: string;
}) {
  const config = await getGscOAuthClientConfig();
  if (!config) {
    throw new AppError(
      "AUTH_CONFIG_MISSING",
      "Missing Google Search Console OAuth configuration",
    );
  }

  const url = new URL(input.request.url);
  const state = await verifyState(
    url.searchParams.get("state"),
    config.clientSecret,
  );
  // An expired, forged, or another session's state carries no page we can
  // trust to send the user back to.
  if (!state || state.userId !== input.userId) {
    return gscLinkErrorRedirect("/", "state_mismatch");
  }
  const fail = (code: GscLinkErrorCode) =>
    gscLinkErrorRedirect(state.callbackPath, code);

  const googleError = url.searchParams.get("error");
  if (googleError) {
    return fail(
      googleError === "access_denied" ? "access_denied" : "oauth_failed",
    );
  }
  const code = url.searchParams.get("code");
  if (!code) return fail("oauth_failed");

  const tokens = await exchangeCode({
    code,
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: getRedirectUri(input.publicOrigin),
  });
  if (!tokens) return fail("oauth_failed");
  // Google's consent screen lets the user approve sign-in while leaving the
  // Search Console box unchecked. That grant gets a 403 on every call, so send
  // them back to check it rather than saving it. An omitted scope means
  // everything requested was granted.
  if (tokens.scope && !tokens.scope.split(/\s+/).includes(GSC_DATA_SCOPE)) {
    return fail("scope_not_granted");
  }
  let googleAccountId: string;
  try {
    googleAccountId = googleIdTokenSchema.parse(
      decodeJwt(tokens.id_token ?? ""),
    ).sub;
  } catch {
    return fail("oauth_failed");
  }

  try {
    await upsertGrant({ userId: input.userId, googleAccountId, tokens });
  } catch (error) {
    console.error("[gsc-oauth] grant save failed", error);
    return fail("connection_save_failed");
  }

  return relativeRedirect(state.callbackPath);
}
