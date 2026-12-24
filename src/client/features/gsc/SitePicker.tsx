import { useId } from "react";
import { useIntl } from "react-intl";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Field } from "@/client/ui/input";
import { Select } from "@/client/ui/select";
import { SkeletonText } from "@/client/ui/skeleton";
import type { GscGrantFailureReason } from "@/shared/gsc";

type SiteOption = {
  siteUrl: string;
  permissionLevel: string;
  selectable: boolean;
  isSelected: boolean;
};

type SecondaryAction = {
  label: string;
  onClick: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

/**
 * What the user can actually do about each failure. "Reconnect" appears only
 * where a fresh grant can fix the problem: sending a rate-limited or
 * policy-blocked user back through Google's consent screen puts them in a loop
 * that cannot succeed, which is what this table exists to prevent.
 *
 * `messageId` rather than `message`: the copy is resolved through react-intl
 * at render, not baked in as an English sentence here.
 */
export const GSC_FAILURE_COPY: Record<
  GscGrantFailureReason,
  { messageId: MessageId; action: "connect" | "reconnect" | "retry" }
> = {
  not_connected: {
    messageId: "gsc.failure.notConnected",
    action: "connect",
  },
  consent_blocked: {
    messageId: "gsc.failure.consentBlocked",
    action: "reconnect",
  },
  grant_expired: {
    messageId: "gsc.failure.grantExpired",
    action: "reconnect",
  },
  provider_error: {
    messageId: "gsc.failure.providerError",
    action: "retry",
  },
  // Only the deployment's operator can enable the API; once they have, a
  // retry works with the grant the user already has.
  api_disabled: {
    messageId: "gsc.failure.apiDisabled",
    action: "retry",
  },
};

/**
 * Verified-property selector for a connected Google account. Shared by the
 * Integrations card and the onboarding step. `secondaryAction` is optional —
 * omit it where there's nothing to cancel/disconnect (e.g. onboarding).
 */
export function SitePicker({
  loading,
  failure,
  sites,
  selectedSiteUrl,
  onSelect,
  onSave,
  saving,
  onConnect,
  onRetry,
  secondaryAction,
}: {
  loading: boolean;
  /** Null while the listing is healthy. */
  failure: GscGrantFailureReason | null;
  sites: SiteOption[];
  selectedSiteUrl: string;
  onSelect: (siteUrl: string) => void;
  onSave: () => void;
  saving: boolean;
  /** Starts the Google OAuth link flow, for both a first connect and a relink. */
  onConnect: () => void;
  onRetry: () => void;
  secondaryAction?: SecondaryAction;
}) {
  const intl = useIntl();
  const fieldId = useId();

  if (loading) {
    return (
      <SkeletonText
        lines={3}
        label={intl.formatMessage({ id: "gsc.sitePicker.loading" })}
      />
    );
  }
  if (failure) {
    const { messageId, action } = GSC_FAILURE_COPY[failure];
    return (
      <div className="space-y-4">
        <Alert
          tone={action === "connect" ? "info" : "warning"}
          className="border-transparent bg-muted/60"
        >
          {intl.formatMessage({ id: messageId })}
        </Alert>
        {action === "retry" ? (
          <Button variant="secondary" onClick={onRetry}>
            {intl.formatMessage({ id: "gsc.tryAgain" })}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="lg"
            icon={<GoogleGlyph />}
            onClick={onConnect}
          >
            {intl.formatMessage({
              id:
                action === "connect"
                  ? "gsc.connectWithGoogle"
                  : "gsc.reconnectWithGoogle",
            })}
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <Field
        id={fieldId}
        className="max-w-md"
        label={intl.formatMessage({ id: "gsc.sitePicker.propertyLabel" })}
      >
        <Select
          id={fieldId}
          size="lg"
          value={selectedSiteUrl}
          onChange={(event) => onSelect(event.target.value)}
          placeholder={intl.formatMessage({
            id: "gsc.sitePicker.selectPlaceholder",
          })}
          options={sites.map((site) => ({
            value: site.siteUrl,
            label: site.selectable
              ? site.siteUrl
              : `${site.siteUrl}${intl.formatMessage({ id: "gsc.sitePicker.noAccessSuffix" })}`,
            disabled: !site.selectable,
          }))}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={onSave} disabled={!selectedSiteUrl} loading={saving}>
          {intl.formatMessage({ id: "gsc.sitePicker.saveProperty" })}
        </Button>
        {secondaryAction ? (
          <Button
            variant={secondaryAction.destructive ? "destructive" : "ghost"}
            onClick={secondaryAction.onClick}
            disabled={secondaryAction.disabled}
          >
            {secondaryAction.label}
          </Button>
        ) : null}
      </div>
      {/* A property missing from this list may live on another Google
          account: reconnecting with Google's account chooser replaces the
          grant, so the hint says the user's other projects move with it. */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="min-w-0 flex-1 basis-60 text-[13px] text-muted-foreground">
          {intl.formatMessage({ id: "gsc.sitePicker.switchAccountHint" })}
        </p>
        <Button variant="secondary" size="sm" onClick={onConnect}>
          {intl.formatMessage({ id: "gsc.sitePicker.switchAccount" })}
        </Button>
      </div>
    </div>
  );
}
