import { hasSelfHostedGscConfig } from "@/server/features/gsc/oauth-config";
import { GscNotConnectedError } from "@/server/features/gsc/services/GscService";
import {
  GSC_API_DISABLED_MESSAGE,
  GscApiError,
  GscTokenError,
} from "@/server/lib/gscClient";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import { buildDashboardUrl } from "@/server/mcp/urls";
import { GSC_SELF_HOSTED_SETUP_DOCS_URL } from "@/shared/gsc";

type ProjectAuthContext = {
  auth: { organizationId: string };
  baseUrl: string;
};

export function connectGscUrl(baseUrl: string, projectId: string): string {
  return buildDashboardUrl(baseUrl, `/p/${projectId}/settings#search-console`);
}

/** Self-hosted GSC requires the operator to provide a Google OAuth client and
 *  BETTER_AUTH_SECRET. Hosted mode always has both; self-hosted tools return this
 *  setup nudge before attempting a token lookup when either is missing. */
export async function missingSelfHostedGoogleClientResponse(
  context: ProjectAuthContext,
  projectId: string,
) {
  const [hosted, configured] = await Promise.all([
    isHostedServerAuthMode(),
    hasSelfHostedGscConfig(),
  ]);
  if (hosted || configured) return null;

  return mcpResponse({
    text: `This self-hosted EchoSEO deployment is not configured for Search Console yet. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and BETTER_AUTH_SECRET, then reconnect Search Console from the project's settings page. Setup docs: ${GSC_SELF_HOSTED_SETUP_DOCS_URL}`,
    meta: buildProjectMeta(context, projectId),
    structuredContent: {
      ok: false,
      connected: false,
      reason: "gsc_oauth_not_configured",
      setupDocsUrl: GSC_SELF_HOSTED_SETUP_DOCS_URL,
    },
  });
}

function describeGscError(error: unknown): string {
  if (error instanceof GscNotConnectedError) {
    return "Search Console is not connected for this project.";
  }
  if (error instanceof GscTokenError) {
    return "The Search Console connection has expired or was revoked. Reconnect it to continue.";
  }
  if (error instanceof GscApiError) {
    return error.apiDisabled
      ? `${GSC_API_DISABLED_MESSAGE} Setup docs: ${GSC_SELF_HOSTED_SETUP_DOCS_URL}`
      : error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

/** Shared failure answer for every Search Console tool. A disabled API gets no reconnect
 *  link: only the deployment's operator can fix it, and pointing the agent at
 *  a reconnect would send the user through a consent screen that can't help. */
export function gscErrorResponse(
  error: unknown,
  meta: ReturnType<typeof buildProjectMeta>,
  connectUrl: string,
) {
  const isNotConnected = error instanceof GscNotConnectedError;
  const apiDisabled = error instanceof GscApiError && error.apiDisabled;
  const hint = isNotConnected
    ? ` Connect it here: ${connectUrl}`
    : apiDisabled
      ? ""
      : ` (reconnect at ${connectUrl})`;
  return mcpResponse({
    text: `${describeGscError(error)}${hint}`,
    meta,
    structuredContent: {
      ok: false,
      reason: isNotConnected
        ? "not_connected"
        : apiDisabled
          ? "gsc_api_disabled"
          : "api_error",
      ...(apiDisabled
        ? { setupDocsUrl: GSC_SELF_HOSTED_SETUP_DOCS_URL }
        : { connectUrl }),
    },
  });
}
