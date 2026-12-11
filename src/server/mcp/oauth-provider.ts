import {
  AuthorizationError,
  OAuthProvider,
  authorizationErrorRedirect,
  type AuthRequest,
  type OAuthHelpers,
} from "@cloudflare/workers-oauth-provider";
import { z } from "zod";
import { getHostedBaseUrl } from "@/lib/auth";
import {
  getMcpResource,
  MCP_OAUTH_SCOPES,
  MCP_SCOPE,
} from "@/lib/oauth-resource";
import { asAppError } from "@/server/lib/errors";
import {
  createWorkersOAuthMcpProps,
  MCP_ROUTE,
  withWorkersOAuthMcpScopes,
} from "@/server/mcp/context";
import {
  handleOAuthConnectionsRequest,
  isOAuthConnectionsPath,
} from "@/server/mcp/oauth-connections";
import { handleOAuthError } from "@/server/mcp/oauth-errors";
import { normalizeClientRegistrationRequest } from "@/server/mcp/oauth-registration";
import { getPublicOrigin } from "@/server/mcp/public-origin";
import { resolveHostedContext } from "@/middleware/ensure-user/hosted";

const OAUTH_AUTHORIZE_PATH = "/api/auth/oauth2/authorize";
const OAUTH_TOKEN_PATH = "/api/auth/oauth2/token";
const OAUTH_REGISTER_PATH = "/api/auth/oauth2/register";

const OAUTH_CONSENT_RESPONSE_PATH = "/api/oauth/consent";
const OAUTH_AUTHORIZATION_PARAM_NAMES = [
  "response_type",
  "client_id",
  "redirect_uri",
  "scope",
  "state",
  "code_challenge",
  "code_challenge_method",
  "resource",
] as const;
// Keep access tokens reasonably short-lived while allowing refresh tokens to
// preserve MCP sessions across normal usage: a grant lives 30 days from its
// last refresh, so an agent in regular use is never signed out, and one left
// idle for 30 days has to be authorized again.
const MCP_ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 24;
const MCP_REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
// Dynamically registered clients expire this long after registration, renewed
// by the provider while in use (the library default is 90 days).
const MCP_CLIENT_REGISTRATION_TTL_SECONDS = 60 * 60 * 24 * 365;

export type OpenSeoOAuthEnv = Env & {
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER?: OAuthHelpers;
};

type AppFetch = (request: Request) => Response | Promise<Response>;

type OAuthExecutionContext = ExecutionContext & {
  props?: unknown;
};

type ExportedHandlerWithFetch<Env> = ExportedHandler<Env> & {
  fetch: NonNullable<ExportedHandler<Env>["fetch"]>;
};

const consentResponseSchema = z.object({
  accept: z.boolean(),
  query: z.string(),
});

function getOAuthHelpers(env: OpenSeoOAuthEnv) {
  if (!env.OAUTH_PROVIDER) {
    throw new Error("OAuth provider helpers are unavailable");
  }

  return env.OAUTH_PROVIDER;
}

function getMcpResourceForRequest(request: Request) {
  const publicOrigin = getPublicOrigin(request);
  const url = new URL(publicOrigin);
  // Portless exposes local development through a DNS-rebinding-safe
  // `*.localhost` subdomain over http. Keep that request working while using
  // the provider's loopback-only http allowance.
  if (url.protocol === "http:" && url.hostname.endsWith(".localhost")) {
    url.hostname = "localhost";
  }
  return getMcpResource(url.origin);
}

function getRelativeRequestTarget(request: Request) {
  const url = new URL(request.url);
  return `${url.pathname}${url.search}`;
}

function redirectToSignIn(request: Request) {
  const signInUrl = new URL("/sign-in", request.url);
  signInUrl.searchParams.set("redirect", getRelativeRequestTarget(request));
  return Response.redirect(signInUrl.toString(), 302);
}

function invalidOAuthRequestResponse(error: unknown) {
  return new Response(
    error instanceof Error ? error.message : "Invalid OAuth request",
    { status: 400 },
  );
}

function jsonResponse(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");

  return new Response(JSON.stringify(body), {
    ...init,
    headers,
  });
}

function csrfProtected(request: Request) {
  const origin = request.headers.get("Origin");
  return origin === getPublicOrigin(request);
}

async function getAuthorizeSessionBlocker(request: Request) {
  try {
    await resolveHostedContext(request.headers);
    return null;
  } catch (error) {
    const appError = asAppError(error);
    if (appError?.code === "UNAUTHENTICATED") {
      return redirectToSignIn(request);
    }

    if (appError?.code === "AUTH_CONFIG_MISSING") {
      return new Response("Missing Better Auth hosted configuration", {
        status: 500,
      });
    }

    throw error;
  }
}

async function resolveContextForConsent(request: Request) {
  try {
    return await resolveHostedContext(request.headers);
  } catch (error) {
    const appError = asAppError(error);
    if (appError?.code === "UNAUTHENTICATED") {
      return null;
    }
    throw error;
  }
}

function buildConsentUrl(request: Request) {
  const sourceUrl = new URL(request.url);
  const consentUrl = new URL("/oauth-consent", request.url);

  for (const key of OAUTH_AUTHORIZATION_PARAM_NAMES) {
    for (const value of sourceUrl.searchParams.getAll(key)) {
      consentUrl.searchParams.append(key, value);
    }
  }

  return consentUrl;
}

function buildAuthorizeRequestFromConsentQuery(
  request: Request,
  query: string,
) {
  const authorizeUrl = new URL(OAUTH_AUTHORIZE_PATH, request.url);
  const params = new URLSearchParams(query);

  for (const key of OAUTH_AUTHORIZATION_PARAM_NAMES) {
    for (const value of params.getAll(key)) {
      authorizeUrl.searchParams.append(key, value);
    }
  }

  return new Request(authorizeUrl.toString(), {
    headers: request.headers,
  });
}

function withDefaultMcpResource(authRequest: AuthRequest, request: Request) {
  const mcpResource = getMcpResourceForRequest(request);
  if (authRequest.resource && authRequest.resource !== mcpResource) {
    throw new Error(`OAuth resource must be ${mcpResource}`);
  }

  return {
    ...authRequest,
    resource: mcpResource,
  };
}

function getGrantedMcpScopes(requestedScopes: string[]) {
  if (requestedScopes.length === 0) {
    return [...MCP_OAUTH_SCOPES];
  }

  const requested = new Set(requestedScopes);
  const granted = MCP_OAUTH_SCOPES.filter((scope) => requested.has(scope));

  if (!granted.includes(MCP_SCOPE)) {
    throw new Error("The mcp scope is required");
  }

  return granted;
}

async function handleOAuthAuthorizeRequest(
  request: Request,
  env: OpenSeoOAuthEnv,
) {
  const oauth = getOAuthHelpers(env);

  try {
    await oauth.parseAuthRequest(request);
  } catch (error) {
    // A request from a known client with a valid redirect address is answered
    // at that address (RFC 6749 §4.1.2.1); anything else is shown here.
    if (error instanceof AuthorizationError && error.redirectTo) {
      return Response.redirect(error.redirectTo, 302);
    }
    return invalidOAuthRequestResponse(error);
  }

  const sessionBlocker = await getAuthorizeSessionBlocker(request);
  if (sessionBlocker) return sessionBlocker;

  return Response.redirect(buildConsentUrl(request).toString(), 302);
}

// What the consent screen shows about the request it approves: the client's
// registered name and where the approval is sent. Parsing validates the client
// and its redirect address exactly as approving does, so the screen never
// names an address the approval would refuse.
async function handleOAuthConsentDetailsRequest(
  request: Request,
  env: OpenSeoOAuthEnv,
) {
  const context = await resolveContextForConsent(request);
  if (!context) {
    return jsonResponse({ error: "Sign in required" }, { status: 401 });
  }

  const oauth = getOAuthHelpers(env);
  let authRequest: AuthRequest;
  try {
    authRequest = await oauth.parseAuthRequest(
      buildAuthorizeRequestFromConsentQuery(
        request,
        new URL(request.url).search,
      ),
    );
  } catch (error) {
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Invalid OAuth request",
      },
      { status: 400 },
    );
  }

  const client = await oauth.lookupClient(authRequest.clientId);
  return jsonResponse({
    // Self-reported at registration, and optional there.
    clientName: client?.clientName?.trim() || null,
    redirectUri: authRequest.redirectUri,
  });
}

async function handleOAuthConsentResponse(
  request: Request,
  env: OpenSeoOAuthEnv,
) {
  if (request.method === "GET") {
    return handleOAuthConsentDetailsRequest(request, env);
  }

  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  if (!csrfProtected(request)) {
    return jsonResponse({ error: "Invalid request origin" }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid consent response" }, { status: 400 });
  }

  const body = consentResponseSchema.safeParse(rawBody);
  if (!body.success) {
    return jsonResponse({ error: "Invalid consent response" }, { status: 400 });
  }

  const oauth = getOAuthHelpers(env);
  const authorizeRequest = buildAuthorizeRequestFromConsentQuery(
    request,
    body.data.query,
  );

  let authRequest: AuthRequest;
  try {
    authRequest = await oauth.parseAuthRequest(authorizeRequest);
    authRequest = withDefaultMcpResource(authRequest, request);
  } catch (error) {
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Invalid OAuth request",
      },
      { status: 400 },
    );
  }

  if (!body.data.accept) {
    return jsonResponse({
      redirectTo: authorizationErrorRedirect(
        authRequest,
        "access_denied",
        "The user denied access",
      ),
    });
  }

  const context = await resolveContextForConsent(request);
  if (!context) {
    return jsonResponse({ error: "Sign in required" }, { status: 401 });
  }

  let scopes: string[];
  try {
    scopes = getGrantedMcpScopes(authRequest.scope);
  } catch (error) {
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Invalid OAuth scopes",
      },
      { status: 400 },
    );
  }

  const audience = getMcpResourceForRequest(request);
  const props = createWorkersOAuthMcpProps({
    userId: context.userId,
    userEmail: context.userEmail,
    organizationId: context.organizationId,
    clientId: authRequest.clientId,
    scopes,
    audience,
    subject: context.userId,
    baseUrl: getHostedBaseUrl(),
  });

  const { redirectTo } = await oauth.completeAuthorization({
    request: authRequest,
    userId: context.userId,
    metadata: {
      clientId: authRequest.clientId,
      organizationId: context.organizationId,
    },
    scope: scopes,
    props,
    // One client id can serve several installs for one EchoSEO user: ChatGPT
    // reuses the client it registered for an app, and Claude can hold one for
    // a directory entry. The library default revokes the user's other grants
    // for the client, which signed the earlier install out on every new
    // connect. Each grant still expires with its refresh token and is listed,
    // with a Disconnect action, under Connected agents on the AI & MCP page.
    revokeExistingGrants: false,
  });

  return jsonResponse({ redirectTo });
}

function createDefaultHandler(
  appFetch: AppFetch,
): ExportedHandlerWithFetch<OpenSeoOAuthEnv> {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);

      if (url.pathname === OAUTH_AUTHORIZE_PATH) {
        return handleOAuthAuthorizeRequest(request, env);
      }

      if (url.pathname === OAUTH_CONSENT_RESPONSE_PATH) {
        return handleOAuthConsentResponse(request, env);
      }

      if (isOAuthConnectionsPath(url.pathname)) {
        return handleOAuthConnectionsRequest(request, {
          oauth: getOAuthHelpers(env),
          isSameOrigin: csrfProtected(request),
          resolveUserId: async () =>
            (await resolveContextForConsent(request))?.userId ?? null,
        });
      }

      return appFetch(request);
    },
  };
}

const mcpApiHandler: ExportedHandlerWithFetch<OpenSeoOAuthEnv> = {
  async fetch(request, env, ctx) {
    // Loaded on the first /mcp call rather than at worker startup: the MCP
    // stack (the SDK, every tool and its zod schemas) is built at module
    // scope, and evaluating it eagerly counts against the startup CPU limit
    // of every isolate, including the ones that never serve /mcp.
    const { handleAuthenticatedOpenSeoMcpRequest } =
      await import("@/server/mcp/transport");
    return handleAuthenticatedOpenSeoMcpRequest(
      request,
      (ctx as OAuthExecutionContext).props,
      env,
      ctx,
    );
  },
};

function createProvider(appFetch: AppFetch, resource: string) {
  return new OAuthProvider<OpenSeoOAuthEnv>({
    apiRoute: MCP_ROUTE,
    apiHandler: mcpApiHandler,
    defaultHandler: createDefaultHandler(appFetch),
    authorizeEndpoint: OAUTH_AUTHORIZE_PATH,
    tokenEndpoint: OAUTH_TOKEN_PATH,
    clientRegistrationEndpoint: OAUTH_REGISTER_PATH,
    scopesSupported: [...MCP_OAUTH_SCOPES],
    accessTokenTTL: MCP_ACCESS_TOKEN_TTL_SECONDS,
    refreshTokenTTL: MCP_REFRESH_TOKEN_TTL_SECONDS,
    refreshTokenIdleTTL: MCP_REFRESH_TOKEN_TTL_SECONDS,
    clientRegistrationTTL: MCP_CLIENT_REGISTRATION_TTL_SECONDS,
    // Clients registered before the 1.x provider may list a native-app
    // callback (com.example.app:/…) next to their https one; 0.x accepted it.
    allowPrivateUseRedirectUris: true,
    resourceMetadata: {
      resource,
      resource_name: "EchoSEO MCP",
    },
    requiredScopes: [MCP_SCOPE],
    tokenExchangeCallback: ({ props, requestedScope }) => {
      const accessTokenProps = withWorkersOAuthMcpScopes(props, requestedScope);

      return accessTokenProps ? { accessTokenProps } : undefined;
    },
    onError: handleOAuthError,
  });
}

export function createOpenSeoOAuthProvider(appFetch: AppFetch) {
  // One provider per public origin. The provider binds every token to one
  // canonical resource, and the consent handler stamps each grant with
  // `${public origin}/mcp` (withDefaultMcpResource), as the 0.x provider
  // stored it, so grants issued before the upgrade keep refreshing. In
  // production that is the one custom domain.
  const providers = new Map<string, OAuthProvider<OpenSeoOAuthEnv>>();
  const getProvider = (request: Request) => {
    const resource = getMcpResourceForRequest(request);
    let provider = providers.get(resource);
    if (!provider) {
      provider = createProvider(appFetch, resource);
      providers.set(resource, provider);
    }
    return provider;
  };

  return {
    async fetch(request: Request, env: OpenSeoOAuthEnv, ctx: ExecutionContext) {
      const url = new URL(request.url);

      if (url.pathname === OAUTH_REGISTER_PATH) {
        // Cloudflare's provider can reject public DCR clients, but Perplexity
        // does not appear to retry as confidential and instead expects a
        // client_secret. Normalize before handing the request to Cloudflare so
        // it still owns client creation, secret hashing, and token storage.
        request = await normalizeClientRegistrationRequest(request);
      }

      return getProvider(request).fetch(request, env, ctx);
    },
  };
}
