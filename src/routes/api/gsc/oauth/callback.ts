import { createFileRoute } from "@tanstack/react-router";
import { resolveUserContextFromHeaders } from "@/middleware/ensure-user/resolve";
import {
  gscLinkErrorRedirect,
  handleGscOAuthCallback,
} from "@/server/features/gsc/gscOAuth";
import { AppError } from "@/server/lib/errors";
import { responseForAppError } from "@/server/lib/http-errors";
import { getPublicOrigin } from "@/server/mcp/public-origin";

async function handleCallbackRequest(request: Request) {
  try {
    const context = await resolveUserContextFromHeaders(request.headers);
    return await handleGscOAuthCallback({
      request,
      userId: context.userId,
      publicOrigin: getPublicOrigin(request),
    });
  } catch (error) {
    // The browser is mid-redirect from Google: an expired session or a missing
    // config should land back in the app with an explanation, not on a bare
    // status body.
    if (error instanceof AppError) {
      return gscLinkErrorRedirect("/", "oauth_failed");
    }
    return responseForAppError(error, "Search Console OAuth failed");
  }
}

export const Route = createFileRoute("/api/gsc/oauth/callback")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        return handleCallbackRequest(request);
      },
    },
  },
});
