import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Database, KeyRound, type LucideIcon, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { useSession } from "@/lib/auth-client";
import { AUTH_ACTION } from "@/client/features/auth/AuthPage";
import { Alert } from "@/client/ui/alert";
import { Button, buttonClass } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";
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
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="p-6 sm:p-8 sm:pb-6">
        <div className="text-center">
          <EchoSeoLogo className="mx-auto size-10" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-balance break-words">
            {clientName
              ? intl.formatMessage(
                  { id: "authRecovery.oauthConsent.titleWithClient" },
                  { clientName },
                )
              : intl.formatMessage({ id: "authRecovery.oauthConsent.title" })}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">
            {intl.formatMessage({ id: "authRecovery.oauthConsent.subtitle" })}
          </p>
        </div>

        {userEmail || consentRequest.data ? (
          <dl className="mt-6 divide-y divide-border rounded-xl border border-border text-sm">
            {userEmail ? (
              <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                <dt className="shrink-0 text-[13px] text-muted-foreground">
                  {intl.formatMessage({
                    id: "authRecovery.oauthConsent.signedInAs",
                  })}
                </dt>
                <dd className="truncate font-medium" title={userEmail}>
                  {userEmail}
                </dd>
              </div>
            ) : null}
            {consentRequest.data ? (
              <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                <dt className="shrink-0 text-[13px] text-muted-foreground">
                  {intl.formatMessage({
                    id: "authRecovery.oauthConsent.redirectsTo",
                  })}
                </dt>
                <dd
                  className="truncate font-medium"
                  title={consentRequest.data.redirectUri}
                >
                  {redirectTarget(consentRequest.data.redirectUri)}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        <h2 className="mt-6 text-sm font-medium">
          {intl.formatMessage({ id: "authRecovery.oauthConsent.scopesIntro" })}
        </h2>
        <ul className="mt-3 space-y-3.5">
          {scopes.map((scope) => (
            <li key={scope.labelId} className="flex gap-3">
              <span
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted"
                aria-hidden="true"
              >
                <scope.icon className="size-4" />
              </span>
              <div>
                <div className="text-sm font-medium">
                  {intl.formatMessage({ id: scope.labelId })}
                </div>
                <div className="text-[13px] leading-relaxed text-muted-foreground">
                  {intl.formatMessage({ id: scope.descriptionId })}
                </div>
              </div>
            </li>
          ))}
        </ul>

        {consentRequest.isError ? (
          <Alert tone="danger" className="mt-6">
            {intl.formatMessage({
              id: "authRecovery.oauthConsent.error.loadRequest",
            })}
          </Alert>
        ) : null}

        {error ? (
          <Alert tone="danger" className="mt-6">
            {error}
          </Alert>
        ) : null}
      </div>

      <div className="border-t border-border bg-muted/30 px-6 py-5 sm:px-8">
        {appRedirectUrl ? (
          <div className="text-center">
            <p className="text-sm text-muted-foreground">
              {intl.formatMessage({
                id: "authRecovery.oauthConsent.appHandoff",
              })}
            </p>
            <a
              href={appRedirectUrl}
              className={buttonClass(
                "primary",
                "lg",
                false,
                cn("mt-3", AUTH_ACTION),
              )}
            >
              {intl.formatMessage({ id: "authRecovery.oauthConsent.openApp" })}
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              size="lg"
              className={AUTH_ACTION}
              disabled={isSubmitting || !consentRequest.isSuccess}
              onClick={() => void respond(false)}
            >
              {intl.formatMessage({ id: "authRecovery.oauthConsent.deny" })}
            </Button>
            <Button
              size="lg"
              className={AUTH_ACTION}
              disabled={isSubmitting || !consentRequest.isSuccess}
              onClick={() => void respond(true)}
            >
              {isSubmitting
                ? intl.formatMessage({
                    id: "authRecovery.oauthConsent.approving",
                  })
                : intl.formatMessage({
                    id: "authRecovery.oauthConsent.approve",
                  })}
            </Button>
          </div>
        )}

        <p className="mt-4 text-center text-xs leading-relaxed text-pretty text-muted-foreground">
          {intl.formatMessage({ id: "authRecovery.oauthConsent.revokeNotice" })}
        </p>
      </div>
    </div>
  );
}
