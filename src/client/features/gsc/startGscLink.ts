import { toast } from "sonner";
import { createIntl } from "react-intl";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { readClientLocale } from "@/client/i18n/config";
import { MESSAGES } from "@/client/i18n/messages";
import { startGscOAuthLink } from "@/serverFunctions/gsc";

// One link flow at a time: a double-click, or a second Connect click while the
// redirect to Google is pending, would start a second consent screen for a
// state the user then abandons.
let linkRedirectPending = false;

/**
 * Kick off the Google Search Console OAuth grant — a first connect, a
 * reconnect, or a switch to another Google account (the grant is replaced).
 * On success this redirects the whole page to Google's consent screen;
 * `callbackURL` is where Google returns the user afterward, and where a failed
 * connect comes back with a reason (see gscLinkError.ts). Shared by the
 * connect card, the onboarding step, the import modal, and the re-engagement
 * nudge so the link/error/redirect flow stays in one place — callers keep
 * their own analytics/dismissal at the call site.
 *
 * A plain async function, not a component or a hook, so it has no useIntl().
 * It reads its own fallback copy straight from the message catalog instead of
 * taking a caller-supplied string — the same "reads its own ids" approach as
 * the shared components in i18n/messages/en/common.ts, so a caller cannot
 * forget to localize it.
 */
export async function startGscLink(callbackURL: string): Promise<void> {
  if (linkRedirectPending) return;
  linkRedirectPending = true;
  let redirecting = false;
  try {
    const res = await startGscOAuthLink({ data: { callbackURL } });
    redirecting = true;
    window.location.href = res.url;
    // The page is about to unload, so the guard normally never releases — but
    // the browser can cancel a pending navigation (Esc, a beforeunload
    // prompt). Revive the buttons instead of leaving them dead until reload.
    setTimeout(() => {
      linkRedirectPending = false;
    }, 15_000);
  } catch (error) {
    // Coded server failures used to resolve through the English-only standard
    // map, so this toast stayed English on a Vietnamese page. `createIntl` over
    // the same catalog this function already reads keeps ICU arguments correct
    // for every code, which a raw record lookup would leave unsubstituted.
    const locale = readClientLocale();
    const intl = createIntl({ locale, messages: MESSAGES[locale] });
    toast.error(
      getLocalizedErrorMessage(
        intl,
        error,
        MESSAGES[locale]["gsc.startLink.error"],
      ),
    );
  } finally {
    if (!redirecting) linkRedirectPending = false;
  }
}
