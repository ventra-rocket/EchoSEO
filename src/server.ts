import {
  createStartHandler,
  defaultStreamHandler,
} from "@tanstack/react-start/server";
import { routeAgentRequest } from "agents";
import { env as workerEnv } from "cloudflare:workers";
import { resolveUserContextFromHeaders } from "@/middleware/ensure-user/resolve";
import { ProjectRepository } from "@/server/features/projects/repositories/ProjectRepository";
import { runScheduledRankChecks } from "@/server/features/rank-tracking/services/scheduledRankChecks";
import { runScheduledLocalRankRuns } from "@/server/features/local-seo/scheduledLocalRankRuns";
import { runScheduledAiVisibility } from "@/server/features/ai-visibility/scheduledAiVisibility";
import { getOrCreateOrganizationCustomer } from "@/server/billing/subscription";
import {
  isAutumnConfigured,
  isHostedServerAuthMode,
} from "@/server/lib/runtime-env";
import { getAuthMode, isHostedAuthMode } from "@/lib/auth-mode";
import {
  createOpenSeoOAuthProvider,
  type OpenSeoOAuthEnv,
} from "@/server/mcp/oauth-provider";
import { requestWithPublicOrigin } from "@/server/mcp/public-origin";
import { MCP_ROUTE } from "@/server/mcp/context";
import {
  AUTUMN_WEBHOOK_PATH,
  handleAutumnWebhookRequest,
} from "@/server/billing/autumn-webhook";
import {
  FREE_SEO_CHECK_API_PATH,
  FREE_SEO_CHECK_CHECK_PATH,
  FREE_SEO_CHECK_CHECK_ROUTE_PREFIX,
  FREE_SEO_CHECK_CONFIG_PATH,
  FREE_SEO_CHECK_CONFIRM_PATH,
  FREE_SEO_CHECK_DEEP_START_PATH,
  FREE_SEO_CHECK_REPORT_PATH,
  FREE_SEO_CHECK_SITE_FILMSTRIP_PATH,
  FREE_SEO_CHECK_SITE_SCREENSHOT_PATH,
  FREE_SEO_CHECK_REPORT_ROUTE_PREFIX,
  publicUrl,
} from "@/shared/free-seo-check";
import { handleFreeSeoCheckRequest } from "@/server/services/seo-check/api";
import {
  buildCheckPageMetaTags,
  handleCheckReadRequest,
} from "@/server/services/seo-check/check-read";
import { escapeHtml } from "@/server/services/seo-check/output-encode";
import { handleFreeSeoCheckPublicConfigRequest } from "@/server/services/seo-check/public-config";
import { handleStartDeepCheckRequest } from "@/server/services/seo-check/deep-start";
import { handleConfirmDeepCheckRequest } from "@/server/services/seo-check/deep-confirm";
import { handleDeepReportRequest } from "@/server/services/seo-check/deep-report";
import {
  handleSiteFilmstripRequest,
  handleSiteScreenshotRequest,
} from "@/server/services/seo-check/site-screenshot";
import {
  FREE_CHECK_RETENTION_CRON,
  sweepFreeCheckRetention,
} from "@/server/services/seo-check/retention";
import { sweepAuditRetention } from "@/server/features/audit/retention";
import {
  FREE_CHECK_REPORT_EMAIL_CRON,
  sweepReportReadyEmails,
} from "@/server/services/seo-check/report-ready-email";
import { parseAssistantWorkspaceName } from "@/shared/assistant-workspace";
import {
  REPORT_UNSUBSCRIBE_PATH,
  WEEKLY_REPORT_AGENT_ROUTE_PREFIX,
} from "@/shared/reports";
import { handleReportUnsubscribeRequest } from "@/server/features/reports/unsubscribe-route";
import { CSP_REPORT_PATH, handleCspReport } from "@/server/lib/csp";
import { createDurableRateLimiter } from "@/server/lib/keyed-rate-limit";
import { withSecurityHeaders } from "@/server/lib/security-headers";

const startHandler = createStartHandler(defaultStreamHandler);

// Every app response gets the security headers here, rather than per call
// site, so the OAuth-provider path — which serves app documents through this
// same function — is covered too. The nonce reaches the document's inline
// scripts through the router (router.tsx).
async function appFetch(request: Request): Promise<Response> {
  const cspNonce = crypto.randomUUID();
  const response = await startHandler(request, { context: { cspNonce } });
  return withSecurityHeaders(request, response, {
    cspNonce,
    reportOnly: isHostedAuthMode(workerEnv.AUTH_MODE),
    posthogHost: workerEnv.POSTHOG_HOST,
  });
}

const openSeoOAuthProvider = createOpenSeoOAuthProvider(appFetch);

// Authorize an onboarding-chat connection in the Worker, before it reaches the
// Durable Object. The DO instance name is the projectId (set client-side); we
// resolve the session here and confirm the caller's org owns that project, so
// the DO can trust its `name`. Returning a Response rejects; void lets it through.
async function authorizeOnboardingChat(
  request: Request,
  projectId: string,
): Promise<Response | undefined> {
  let context;
  try {
    context = await resolveUserContextFromHeaders(request.headers);
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }
  const project = await ProjectRepository.getAccessibleProject(
    projectId,
    context,
  );
  if (!project) {
    return new Response("Forbidden", { status: 403 });
  }
  // Ensure the org's Autumn customer exists (and gets its default onboarding-plan
  // credits) before the DO checks the balance — otherwise a brand-new org's first
  // message can hit a false "out of credits" gate. Hosted-only; self-hosted has
  // no Autumn. Guarded on Autumn being configured: with billing deferred this
  // call would throw on the missing secret, 500-ing the chat gateway; degrade
  // instead (the DO's own credit gate is likewise bypassed under open access).
  if ((await isHostedServerAuthMode()) && (await isAutumnConfigured())) {
    await getOrCreateOrganizationCustomer(context);
  }
  return undefined;
}

async function authorizeAssistantWorkspace(
  request: Request,
  name: string,
): Promise<Response | undefined> {
  const identity = parseAssistantWorkspaceName(name);
  if (!identity) {
    return new Response("Invalid assistant workspace", { status: 400 });
  }

  let context;
  try {
    context = await resolveUserContextFromHeaders(request.headers);
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }
  if (context.userId !== identity.userId) {
    return new Response("Forbidden", { status: 403 });
  }
  const project = await ProjectRepository.getAccessibleProject(
    identity.projectId,
    context,
  );
  return project ? undefined : new Response("Forbidden", { status: 403 });
}

// Route /agents/* to the chat DOs. Auth happens here (both the WS upgrade and
// any HTTP message-history fetch), keeping it off the OAuth wrapper and
// TanStack route guard below.
async function routeOnboardingChatAgent(
  request: Request,
  env: Env,
): Promise<Response> {
  // The periodic-report agent has no client surface: it is driven by its own
  // alarms and by server-side RPC. `routeAgentRequest` would happily expose it
  // under this prefix, where it would fall into the onboarding authorizer and
  // be checked as if its instance name were a project id. Refuse it outright
  // instead of relying on that mismatch to deny by accident.
  if (
    new URL(request.url).pathname.startsWith(WEEKLY_REPORT_AGENT_ROUTE_PREFIX)
  ) {
    return new Response("Not found", { status: 404 });
  }
  const response = await routeAgentRequest(request, env, {
    onBeforeConnect: (req, lobby) =>
      new URL(req.url).pathname.startsWith("/agents/assistant-workspace/")
        ? authorizeAssistantWorkspace(req, lobby.name)
        : authorizeOnboardingChat(req, lobby.name),
    onBeforeRequest: (req, lobby) =>
      new URL(req.url).pathname.startsWith("/agents/assistant-workspace/")
        ? authorizeAssistantWorkspace(req, lobby.name)
        : authorizeOnboardingChat(req, lobby.name),
  });
  return response ?? new Response("Not found", { status: 404 });
}

/**
 * Renders `/r/{id}` with the headers its bearer-capability link requires.
 *
 * The id in the URL is the only thing protecting the report, so
 * `Referrer-Policy: no-referrer` keeps it out of the `Referer` sent to the
 * Google citation links the report renders. `X-Robots-Tag: noindex` keeps a
 * link that gets pasted somewhere public out of search results, and unlike the
 * in-page `<meta>` it does not depend on the crawler executing the shell.
 */
async function fetchSharedReportPage(request: Request): Promise<Response> {
  const response = await appFetch(request);
  const headers = new Headers(response.headers);
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Robots-Tag", "noindex");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Renders `/c/{id}` — the shareable Lite check page — with the same
 * bearer-capability headers as `/r/` plus server-injected OG tags.
 *
 * The OG tags are injected here with HTMLRewriter rather than emitted by a
 * route loader, because a `/c/$id` loader has no server-safe way to reach the
 * snapshot: the route file is client-bundled (so it cannot import
 * `cloudflare:workers` to read R2), every `createServerFn` passes the global
 * auth middleware (which requires a session in every AUTH_MODE — the reason
 * all free-check endpoints are raw Worker routes), and a Worker cannot
 * subrequest its own custom domain to call the public read endpoint during
 * SSR. Injection reads the snapshot once, directly from R2, and appends the
 * tags into the SSR'd `<head>`; a missing/corrupt snapshot skips injection and
 * the shell renders its own error state.
 */
async function fetchSharedCheckPage(request: Request): Promise<Response> {
  const response = await appFetch(request);
  const headers = new Headers(response.headers);
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Robots-Tag", "noindex");
  const wrapped = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });

  // Everything after the prefix is the candidate id; buildCheckPageMetaTags
  // re-guards it against the UUID shape before touching R2.
  const checkId = new URL(request.url).pathname.slice(
    FREE_SEO_CHECK_CHECK_ROUTE_PREFIX.length,
  );

  let tags;
  try {
    tags = await buildCheckPageMetaTags(checkId, publicUrl);
  } catch (error) {
    // The card is decoration on top of a working page — never let a transient
    // R2 failure take the page down with it.
    console.error("free-seo-check: share OG injection failed", error);
    return wrapped;
  }
  if (!tags || !headers.get("content-type")?.includes("text/html")) {
    return wrapped;
  }

  const metaHtml = tags
    .map(
      (tag) =>
        `<meta ${tag.attr}="${escapeHtml(tag.key)}" content="${escapeHtml(tag.content)}">`,
    )
    .join("");
  return new HTMLRewriter()
    .on("head", {
      element(element) {
        element.append(metaHtml, { html: true });
      },
    })
    .transform(wrapped);
}

function fetch(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Response | Promise<Response> {
  const authMode = getAuthMode(env.AUTH_MODE);
  const publicRequest = requestWithPublicOrigin(request);
  const pathname = new URL(publicRequest.url).pathname;

  if (pathname.startsWith("/agents/")) {
    return routeOnboardingChatAgent(publicRequest, env);
  }

  // Only hosted deployments send the report-only policy, so only they take
  // reports. A page that trips the policy posts a handful at once.
  if (
    pathname === CSP_REPORT_PATH &&
    request.method === "POST" &&
    isHostedAuthMode(authMode)
  ) {
    return handleCspReport(
      publicRequest,
      createDurableRateLimiter(env.RATE_LIMIT_DO, {
        limit: 30,
        windowMs: 60 * 1000,
        label: "csp-report",
      }),
      workerEnv.POSTHOG_HOST,
    );
  }

  // Public in every AUTH_MODE — bypasses the TanStack Start server-function
  // pipeline (and its global auth middleware) entirely. See
  // shared/free-seo-check.ts for why this can't be a createServerFn.
  if (pathname === FREE_SEO_CHECK_API_PATH) {
    return handleFreeSeoCheckRequest(publicRequest);
  }

  if (pathname === FREE_SEO_CHECK_CONFIG_PATH) {
    return handleFreeSeoCheckPublicConfigRequest(publicRequest, env);
  }

  if (pathname === FREE_SEO_CHECK_DEEP_START_PATH) {
    return handleStartDeepCheckRequest(publicRequest);
  }

  if (pathname === FREE_SEO_CHECK_CONFIRM_PATH) {
    return handleConfirmDeepCheckRequest(publicRequest);
  }

  // Public in every AUTH_MODE, for the same reason as the confirm route above:
  // the recipient of a periodic report need not be a signed-in member, and an
  // RFC 8058 one-click POST arrives from the mail provider with no session at
  // all. Placed before the hosted-mode OAuth wrapper, which would otherwise
  // answer it with a redirect the provider reads as a refused opt-out.
  if (pathname === REPORT_UNSUBSCRIBE_PATH) {
    return handleReportUnsubscribeRequest(publicRequest);
  }

  if (pathname === FREE_SEO_CHECK_REPORT_PATH) {
    return handleDeepReportRequest(publicRequest);
  }

  if (pathname === FREE_SEO_CHECK_CHECK_PATH) {
    return handleCheckReadRequest(publicRequest);
  }

  if (pathname === FREE_SEO_CHECK_SITE_SCREENSHOT_PATH) {
    return handleSiteScreenshotRequest(publicRequest);
  }

  // Read-only companion to the capture route: serves the stored filmstrip
  // bundle or 404s, and never renders — see handleSiteFilmstripRequest.
  if (pathname === FREE_SEO_CHECK_SITE_FILMSTRIP_PATH) {
    return handleSiteFilmstripRequest(publicRequest);
  }

  // The shareable report page needs no session in any AUTH_MODE, so it renders
  // through appFetch directly here rather than falling through the auth
  // branches below — that also makes its headers deterministic per mode.
  if (pathname.startsWith(FREE_SEO_CHECK_REPORT_ROUTE_PREFIX)) {
    return fetchSharedReportPage(request);
  }

  if (pathname.startsWith(FREE_SEO_CHECK_CHECK_ROUTE_PREFIX)) {
    return fetchSharedCheckPage(request);
  }

  if (isHostedAuthMode(authMode)) {
    if (pathname === AUTUMN_WEBHOOK_PATH) {
      return handleAutumnWebhookRequest(publicRequest);
    }

    return openSeoOAuthProvider.fetch(
      publicRequest,
      env as OpenSeoOAuthEnv,
      ctx,
    );
  }

  if (
    (authMode === "cloudflare_access" || authMode === "local_noauth") &&
    pathname === MCP_ROUTE
  ) {
    // Lazy for the same reason as oauth-provider.ts's apiHandler: the MCP
    // stack is too heavy to evaluate at every isolate's startup.
    return import("@/server/mcp/transport").then(
      ({ handleSelfHostedOpenSeoMcpRequest }) =>
        handleSelfHostedOpenSeoMcpRequest(publicRequest, authMode, env, ctx),
    );
  }

  return appFetch(request);
}

// Export Workflow classes as named exports
export { SiteAuditWorkflow } from "./server/workflows/SiteAuditWorkflow";
export { RankCheckWorkflow } from "./server/workflows/RankCheckWorkflow";
export { DeepSeoCheckWorkflow } from "./server/workflows/deep-seo-check-workflow";
export { AuditExportWorkflow } from "./server/workflows/AuditExportWorkflow";
export { LocalRankWorkflow } from "./server/workflows/LocalRankWorkflow";
export { AiVisibilityWorkflow } from "./server/workflows/AiVisibilityWorkflow";
// Durable Object class for the onboarding strategy chat (Agents SDK).
export { OnboardingChatAgent } from "./server/features/onboarding/OnboardingChatAgent";
export { AssistantWorkspaceAgent } from "./server/features/assistant-workspace/AssistantWorkspaceAgent";
// Durable Object class for the per-target periodic report scheduler; it holds
// the weekly alarm, so it must be registered even though nothing routes to it.
export { WeeklyReportAgent } from "./server/features/reports/WeeklyReportAgent";
// Durable Object class for the free SEO checker's per-IP rate limiter.
export { IpRateLimiterDO } from "./server/services/seo-check/rate-limit-do";

export default {
  fetch,
  async scheduled(
    controller: ScheduledController,
    env: Env,
    _ctx: ExecutionContext,
  ) {
    // Several schedules share this handler; the cron string is what separates
    // them. Each free-check sweep runs on its own cadence — retention daily,
    // report emails every 5 minutes — so neither inherits rank tracking's
    // 15-minute tick and the D1 work each does stays proportional to its job.
    if (controller.cron === FREE_CHECK_RETENTION_CRON) {
      // Two independent daily sweeps share this schedule. Each is caught on its
      // own: a failure in one must not skip the other, since both delete data
      // past its retention deadline.
      try {
        await sweepFreeCheckRetention();
      } catch (error) {
        console.error("[cron] free-check retention sweep failed", error);
      }
      try {
        await sweepAuditRetention();
      } catch (error) {
        console.error("[cron] audit retention sweep failed", error);
      }
      return;
    }

    if (controller.cron === FREE_CHECK_REPORT_EMAIL_CRON) {
      await sweepReportReadyEmails();
      return;
    }

    // Each 15-minute job is caught on its own, so one failing never skips
    // the others.
    try {
      await runScheduledRankChecks(env);
    } catch (error) {
      console.error("[cron] rank tracking tick failed", error);
    }
    // Local rank grids share the 15-minute tick. Caught on its own so a
    // failure here never reads as a rank-tracking failure, nor the reverse.
    try {
      await runScheduledLocalRankRuns(env);
    } catch (error) {
      console.error("[cron] local rank grid tick failed", error);
    }
    // Opt-in weekly prompt tracking shares the tick, contained the same way.
    try {
      await runScheduledAiVisibility(env);
    } catch (error) {
      console.error("[cron] ai visibility tick failed", error);
    }
  },
};
