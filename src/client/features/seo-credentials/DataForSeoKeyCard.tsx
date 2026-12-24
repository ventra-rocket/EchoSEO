import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { toast } from "sonner";
import { Section } from "@/client/components/Page";
import { getErrorCode } from "@/client/lib/error-messages";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { SkeletonText } from "@/client/ui/skeleton";
import {
  deleteDataforseoKey,
  getDataforseoKeyStatus,
  saveDataforseoKey,
} from "@/serverFunctions/seo-credentials";

const STATUS_KEY = ["dataforseoKeyStatus"];
const GET_KEY_URL = "https://dataforseo.com/";

/** What the save probes established about the account behind the key. */
type KeyReadiness = Awaited<ReturnType<typeof saveDataforseoKey>>["readiness"];

/** Toast wording per readiness. Only `ready` is a plain success: the other two
 * are the states the old single-probe save used to report as success anyway. */
const READINESS_TOAST: Record<
  KeyReadiness,
  { messageId: string; notify: (message: string) => void }
> = {
  ready: { messageId: "seoProvider.toast.saved", notify: toast.success },
  not_serving: {
    messageId: "seoProvider.toast.savedNotServing",
    notify: toast.warning,
  },
  unknown: {
    messageId: "seoProvider.toast.savedReadinessUnknown",
    notify: toast.warning,
  },
};

const READINESS_NOTICE_MESSAGE_ID: Record<KeyReadiness, string | null> = {
  ready: null,
  not_serving: "seoProvider.notice.notServing",
  unknown: "seoProvider.notice.readinessUnknown",
};

/** Map a failed save/remove to a localized toast: a rejected or malformed key is
 * shown as invalid, an authorization failure as forbidden, everything else as a
 * generic error. */
function mutationErrorMessageId(error: unknown): string {
  switch (getErrorCode(error)) {
    // Not folded in with VALIDATION_ERROR: the auth probe raises this for a 403
    // too, and telling someone with a correct key to re-check their base64
    // sends them to fix the one thing that is not broken.
    case "DATAFORSEO_AUTH_FAILED":
      return "seoProvider.toast.authFailed";
    case "VALIDATION_ERROR":
      return "seoProvider.toast.invalidKey";
    case "FORBIDDEN":
      return "seoProvider.toast.forbidden";
    default:
      return "seoProvider.toast.error";
  }
}

/**
 * Settings card for the organization's DataForSEO API key. Owners and admins can
 * paste their own key (validated live before it is stored) or remove it. Removing
 * it falls back to the operator's platform key only where the runtime allows that
 * key to be spent; the status query reports whether it does, because on hosted
 * open-access deployments policy refuses it and nothing is left to fall back to.
 * The key is write-only from the client: the status query returns a source badge
 * and a masked last-4, never the key itself. Rendered only for callers the server
 * reports as able to manage the key.
 */
export function DataForSeoKeyCard() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [apiKey, setApiKey] = React.useState("");
  // Held only for this session: readiness is time-varying (an account that
  // refuses today can start answering tomorrow on its own), so persisting it
  // would just replace one stale claim with another.
  const [readiness, setReadiness] = React.useState<KeyReadiness | null>(null);

  const statusQuery = useQuery({
    queryKey: STATUS_KEY,
    queryFn: () => getDataforseoKeyStatus(),
  });
  const status = statusQuery.data;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: STATUS_KEY });
    // Also refresh the app-wide status the feature-query gates read
    // (["seoApiKeyStatus"]) so connecting or removing a key flips the gates and
    // banner immediately instead of after the 5-minute staleTime.
    void queryClient.invalidateQueries({ queryKey: ["seoApiKeyStatus"] });
  };

  const saveMutation = useMutation({
    mutationFn: (key: string) => saveDataforseoKey({ data: { apiKey: key } }),
    onSuccess: (result) => {
      const { messageId, notify } = READINESS_TOAST[result.readiness];
      notify(intl.formatMessage({ id: messageId }));
      setReadiness(result.readiness);
      setApiKey("");
      invalidate();
    },
    onError: (error) =>
      toast.error(intl.formatMessage({ id: mutationErrorMessageId(error) })),
  });

  const removeMutation = useMutation({
    mutationFn: () => deleteDataforseoKey(),
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "seoProvider.toast.removed" }));
      setReadiness(null);
      invalidate();
    },
    onError: (error) =>
      toast.error(intl.formatMessage({ id: mutationErrorMessageId(error) })),
  });

  // The server is the real authority; once we know the caller cannot manage the
  // key, hide the whole section (viewers never see it).
  if (statusQuery.isSuccess && !status?.canManage) return null;

  const busy = saveMutation.isPending || removeMutation.isPending;
  const trimmedKey = apiKey.trim();

  return (
    <Section
      title={intl.formatMessage({ id: "seoProvider.section" })}
      actions={
        statusQuery.isSuccess ? (
          <SourceBadge
            source={status?.source ?? "none"}
            last4={status?.last4}
          />
        ) : null
      }
    >
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        {intl.formatMessage({ id: "seoProvider.description" })}
        {/* Only where the server confirms a reachable operator key. Hosted
            open-access deployments refuse the global key by policy, so
            "leave this empty" there means no data, forever. */}
        {status?.platformDefaultAvailable
          ? ` ${intl.formatMessage({ id: "seoProvider.platformDefault" })}`
          : null}{" "}
        <a
          href={GET_KEY_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="signal-focus rounded font-medium text-primary underline-offset-2 hover:underline"
        >
          {intl.formatMessage({ id: "seoProvider.getKey" })}
        </a>
      </p>

      <div className="mt-4 border-t border-border pt-4">
        {statusQuery.isLoading ? (
          <SkeletonText
            lines={2}
            label={intl.formatMessage({ id: "seoProvider.checking" })}
          />
        ) : statusQuery.isError ? (
          <Alert tone="danger">
            {intl.formatMessage({ id: "seoProvider.loadError" })}
          </Alert>
        ) : (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (trimmedKey && !busy) saveMutation.mutate(trimmedKey);
            }}
          >
            <Field
              id="dataforseo-api-key"
              className="min-w-0 flex-1 basis-64"
              label={intl.formatMessage({ id: "seoProvider.inputLabel" })}
            >
              <Input
                id="dataforseo-api-key"
                type="password"
                size="lg"
                autoComplete="off"
                spellCheck={false}
                value={apiKey}
                disabled={busy}
                onChange={(event) => setApiKey(event.currentTarget.value)}
                placeholder={intl.formatMessage({
                  id: "seoProvider.placeholder",
                })}
              />
            </Field>
            <Button
              type="submit"
              size="lg"
              disabled={!trimmedKey || removeMutation.isPending}
              loading={saveMutation.isPending}
            >
              {intl.formatMessage({ id: "seoProvider.save" })}
            </Button>
            {status?.source === "org" ? (
              <Button
                variant="destructive"
                size="lg"
                disabled={saveMutation.isPending}
                loading={removeMutation.isPending}
                onClick={() => removeMutation.mutate()}
              >
                {intl.formatMessage({ id: "seoProvider.remove" })}
              </Button>
            ) : null}
          </form>
        )}
      </div>

      {readiness ? <ReadinessNotice readiness={readiness} /> : null}
    </Section>
  );
}

/**
 * What the save actually proved, kept on the card rather than only in a toast
 * that vanishes. Silent when the account answered — a working key needs no
 * explanation.
 */
function ReadinessNotice({ readiness }: { readiness: KeyReadiness }) {
  const intl = useIntl();
  const messageId = READINESS_NOTICE_MESSAGE_ID[readiness];
  if (!messageId) return null;

  return (
    <Alert tone="warning" className="mt-4 border-transparent bg-muted/60">
      <p>{intl.formatMessage({ id: messageId })}</p>
      <Link
        to="/help/dataforseo-api-key"
        className="signal-focus mt-1 inline-block rounded font-medium text-primary underline-offset-2 hover:underline"
      >
        {intl.formatMessage({ id: "seoProvider.notice.helpLink" })}
      </Link>
    </Alert>
  );
}

const SOURCE_BADGE = {
  org: { messageId: "seoProvider.badge.org", tone: "success" },
  global: { messageId: "seoProvider.badge.global", tone: "info" },
  none: { messageId: "seoProvider.badge.none", tone: "neutral" },
} as const;

function SourceBadge({
  source,
  last4,
}: {
  source: keyof typeof SOURCE_BADGE;
  last4: string | null | undefined;
}) {
  const intl = useIntl();
  const { messageId, tone } = SOURCE_BADGE[source];
  return (
    <Badge dot tone={tone}>
      {intl.formatMessage({ id: messageId })}
      {source === "org" && last4 ? (
        <span className="tabular-nums opacity-80">···· {last4}</span>
      ) : null}
    </Badge>
  );
}
