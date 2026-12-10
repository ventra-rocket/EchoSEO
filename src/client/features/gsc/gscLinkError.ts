import { useEffect } from "react";
import { useIntl } from "react-intl";
import { toast } from "sonner";
import type { MessageId } from "@/client/i18n/messages";
import { captureClientEvent } from "@/client/lib/posthog";
import {
  GSC_LINK_ERROR_CODES,
  GSC_LINK_ERROR_PARAM,
  type GscLinkErrorCode,
} from "@/shared/gsc";

const GSC_LINK_ERROR_MESSAGE_IDS: Record<GscLinkErrorCode, MessageId> = {
  access_denied: "gsc.linkError.accessDenied",
  scope_not_granted: "gsc.linkError.scopeNotGranted",
  state_mismatch: "gsc.linkError.stateMismatch",
  connection_save_failed: "gsc.linkError.connectionSaveFailed",
  oauth_failed: "gsc.linkError.oauthFailed",
};

let captured: GscLinkErrorCode | null = null;
let didCapture = false;

/**
 * Read and scrub the failure marker the Search Console OAuth callback puts on
 * the page it returns to. Called at __root's module scope, before the router
 * starts: a route loader may redirect (`/` bounces to the project dashboard)
 * and replace the URL before any effect could read it. history.replaceState
 * rather than a router navigate, because the param is one-shot and foreign to
 * every route's search schema. Idempotent; the first call wins.
 */
export function captureGscLinkError() {
  if (didCapture || typeof window === "undefined") return;
  didCapture = true;
  const url = new URL(window.location.href);
  const code = url.searchParams.get(GSC_LINK_ERROR_PARAM);
  if (code === null) return;
  captured =
    GSC_LINK_ERROR_CODES.find((known) => known === code) ?? "oauth_failed";
  url.searchParams.delete(GSC_LINK_ERROR_PARAM);
  window.history.replaceState(window.history.state, "", url);
}

/**
 * Explains a failed Search Console connect wherever the user landed — the
 * connect card, onboarding, the import modal or the re-engagement nudge all
 * start the same flow, and some of those pages have no connect surface left
 * to show an inline error. Renders nothing; mount it after the <Toaster/> so
 * the toaster is subscribed before this effect publishes.
 */
export function GscLinkErrorToast(): null {
  const intl = useIntl();
  useEffect(() => {
    captureGscLinkError();
    const code = captured;
    if (!code) return;
    captured = null;
    toast.error(intl.formatMessage({ id: "gsc.linkError.title" }), {
      description: intl.formatMessage({ id: GSC_LINK_ERROR_MESSAGE_IDS[code] }),
      duration: 15_000,
    });
    captureClientEvent("gsc:connect_error", { error_code: code });
  }, [intl]);
  return null;
}
