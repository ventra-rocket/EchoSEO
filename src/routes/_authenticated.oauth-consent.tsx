import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  Check,
  Database,
  KeyRound,
  type LucideIcon,
  RefreshCw,
  User,
} from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { useSession } from "@/lib/auth-client";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import { MCP_OAUTH_SCOPES } from "@/lib/oauth-resource";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/oauth-consent")({
  // Reads the authorize params from window.location, which only the browser
  // has.
  ssr: false,
  component: OAuthConsentPage,
});

type ConsentScope = {
  icon: LucideIcon;
  labelId: MessageId;
  descriptionId: MessageId;
};

const BASE_SCOPES = [
  {
    icon: Database,
    labelId: "authRecovery.oauthConsent.scope.readData.label",
    descriptionId: "authRecovery.oauthConsent.scope.readData.description",
  },
  {
    icon: KeyRound,
    labelId: "authRecovery.oauthConsent.scope.actOnBehalf.label",
    descriptionId: "authRecovery.oauthConsent.scope.actOnBehalf.description",
  },
] as const satisfies readonly ConsentScope[];

// `offline_access` is optional per authorization request — only clients that
// want a refresh token ask for it — so it renders as an extra bullet instead
// of always-on copy like the two scopes above.
const OFFLINE_ACCESS_SCOPE = {
  icon: RefreshCw,
  labelId: "authRecovery.oauthConsent.scope.offlineAccess.label",
  descriptionId: "authRecovery.oauthConsent.scope.offlineAccess.description",
} as const satisfies ConsentScope;

// What the server validated about this request (GET /api/oauth/consent): the
// client must be registered and the redirect address must be one it
// registered, exactly as approving requires. The name itself is whatever the
// client registered with, so the redirect target is shown next to it — that
// is the part a look-alike app cannot fake.
const consentRequestSchema = z.object({
  clientName: z.string().nullable(),
  redirectUri: z.string(),
});
type ConsentRequest = z.infer<typeof consentRequestSchema>;

// An absent `scope` param means the server grants every MCP scope (see
// getGrantedMcpScopes in oauth-provider.ts) — mirrored here so the consent
// list matches what will actually be granted.
function getConsentRequestedScopes(search: string): string[] {
  const raw = new URLSearchParams(search).get("scope");
  const requested = raw ? raw.split(" ").filter(Boolean) : [];
  return requested.length > 0 ? requested : [...MCP_OAUTH_SCOPES];
}

// Where the approval is sent. Only https is shown bare, so an app link
// (claude://) or a plain http address never reads as a website.
function redirectTarget(redirectUri: string) {
  const url = new URL(redirectUri);
  return url.protocol === "https:" ? url.host : `${url.protocol}//${url.host}`;
}

async function fetchConsentRequest(query: string): Promise<ConsentRequest> {
  const response = await fetch(`/api/oauth/consent${query}`);
  if (!response.ok) {
    throw new Error(`Consent request failed with ${response.status}`);
  }
  return consentRequestSchema.parse(await response.json());
}

function OAuthConsentPage() {
  const intl = useIntl();
  const { data: session } = useSession();
  const query = window.location.search;
  const consentRequest = useQuery({
    queryKey: ["mcpConsentRequest", query],
    queryFn: () => fetchConsentRequest(query),
    retry: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appRedirectUrl, setAppRedirectUrl] = useState<string | null>(null);

  const userEmail = session?.user?.email ?? null;
  const scopes = getConsentRequestedScopes(query).includes("offline_access")
    ? [...BASE_SCOPES, OFFLINE_ACCESS_SCOPE]
    : BASE_SCOPES;
  const clientName = consentRequest.data?.clientName ?? null;

  async function respond(accept: boolean) {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/oauth/consent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ accept, query }),
      });
      const data: {
        redirectTo?: string;
        error?: string;
      } = await response.json();

      if (!response.ok) {
        setError(
          data.error ??
            intl.formatMessage({
              id: "authRecovery.oauthConsent.error.generic",
            }),
        );
      } else if (data.redirectTo) {
        window.location.assign(data.redirectTo);
        // A web redirect unloads this page. An app link (claude://, cursor://)
        // hands off to the desktop app and leaves the page in place, so stop
        // the spinner and offer the link in case the handoff was missed.
        if (/^https?:/i.test(data.redirectTo)) return;
        setAppRedirectUrl(data.redirectTo);
      } else {
        setError(
          intl.formatMessage({
            id: "authRecovery.oauthConsent.error.missingRedirect",
          }),
        );
      }
    } catch {
      setError(
        intl.formatMessage({ id: "authRecovery.oauthConsent.error.network" }),
      );
    }
    setIsSubmitting(false);
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-base-300 bg-base-100 p-8 shadow-sm">
      <div className="flex flex-col items-center text-center">
        <EchoSeoLogo className="size-10" />
        <h1 className="mt-5 text-xl font-semibold text-balance">
          {clientName
            ? intl.formatMessage(
                { id: "authRecovery.oauthConsent.titleWithClient" },
                { clientName },
              )
            : intl.formatMessage({ id: "authRecovery.oauthConsent.title" })}
        </h1>
        <p className="mt-2 text-sm text-base-content/70">
          {intl.formatMessage({ id: "authRecovery.oauthConsent.subtitle" })}
        </p>
      </div>

      {userEmail ? (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-base-300 bg-base-200/50 px-3 py-2 text-sm">
          <div className="flex size-7 items-center justify-center rounded-full bg-base-300">
            <User className="size-4" />
          </div>
          <div className="flex-1">
            <div className="text-xs text-base-content/60">
              {intl.formatMessage({
                id: "authRecovery.oauthConsent.signedInAs",
              })}
            </div>
            <div className="font-medium">{userEmail}</div>
          </div>
        </div>
      ) : null}

      {consentRequest.data ? (
        <div className="mt-3 flex items-center justify-between gap-4 rounded-lg border border-base-300 px-3 py-2 text-sm">
          <span className="shrink-0 text-xs text-base-content/60">
            {intl.formatMessage({
              id: "authRecovery.oauthConsent.redirectsTo",
            })}
          </span>
          <span
            className="truncate font-medium"
            title={consentRequest.data.redirectUri}
          >
            {redirectTarget(consentRequest.data.redirectUri)}
          </span>
        </div>
      ) : null}

      <div className="mt-6">
        <div className="text-xs font-medium uppercase tracking-wide text-base-content/60">
          {intl.formatMessage({ id: "authRecovery.oauthConsent.scopesIntro" })}
        </div>
        <ul className="mt-3 space-y-3">
          {scopes.map((scope) => (
            <li key={scope.labelId} className="flex gap-3">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <div className="text-sm font-medium">
                  {intl.formatMessage({ id: scope.labelId })}
                </div>
                <div className="text-xs text-base-content/60">
                  {intl.formatMessage({ id: scope.descriptionId })}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {consentRequest.isError ? (
        <div className="mt-6 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          {intl.formatMessage({
            id: "authRecovery.oauthConsent.error.loadRequest",
          })}
        </div>
      ) : null}

      {error ? (
        <div className="mt-6 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </div>
      ) : null}

      {appRedirectUrl ? (
        <div className="mt-8 text-center">
          <p className="text-sm text-base-content/70">
            {intl.formatMessage({ id: "authRecovery.oauthConsent.appHandoff" })}
          </p>
          <a href={appRedirectUrl} className="btn btn-primary mt-3 w-full">
            {intl.formatMessage({ id: "authRecovery.oauthConsent.openApp" })}
          </a>
        </div>
      ) : (
        <div className="mt-8 flex gap-2">
          <button
            type="button"
            className="btn btn-ghost flex-1"
            disabled={isSubmitting || !consentRequest.isSuccess}
            onClick={() => void respond(false)}
          >
            {intl.formatMessage({ id: "authRecovery.oauthConsent.deny" })}
          </button>
          <button
            type="button"
            className="btn btn-primary flex-1"
            disabled={isSubmitting || !consentRequest.isSuccess}
            onClick={() => void respond(true)}
          >
            {isSubmitting
              ? intl.formatMessage({
                  id: "authRecovery.oauthConsent.approving",
                })
              : intl.formatMessage({ id: "authRecovery.oauthConsent.approve" })}
          </button>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-base-content/50">
        {intl.formatMessage({ id: "authRecovery.oauthConsent.revokeNotice" })}
      </p>
    </div>
  );
}
