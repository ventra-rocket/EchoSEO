import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { Badge, type BadgeTone } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { SkeletonText } from "@/client/ui/skeleton";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import { SelfHostedSetupWarning } from "@/client/features/gsc/SelfHostedSetupWarning";
import { SitePicker } from "@/client/features/gsc/SitePicker";
import { startGscLink } from "@/client/features/gsc/startGscLink";
import {
  disconnectGsc,
  getGscConnection,
  listGscSites,
  setGscSite,
} from "@/serverFunctions/gsc";

const GRANT_STATUS_KEY = ["gscGrantStatus"];

export function SearchConsoleConnectionCard({
  projectId,
}: {
  projectId: string;
}) {
  const intl = useIntl();
  const hosted = isHostedClientAuthMode();
  const queryClient = useQueryClient();
  const [picking, setPicking] = React.useState(false);
  const [selectedSiteUrl, setSelectedSiteUrl] = React.useState<string>("");

  const connectionKey = ["gscConnection", projectId];
  const connectionQuery = useQuery({
    queryKey: connectionKey,
    queryFn: () => getGscConnection({ data: { projectId } }),
  });
  const connection = connectionQuery.data;
  const connected = Boolean(connection?.connected);
  const selfHostedNeedsSetup =
    !hosted && connectionQuery.isSuccess && !connection?.googleOAuthConfigured;

  const showPicker = picking || (connection?.currentUserHasGrant && !connected);
  const sitesQuery = useQuery({
    queryKey: ["gscSites", projectId],
    queryFn: () => listGscSites({ data: { projectId } }),
    enabled: Boolean(showPicker && !selfHostedNeedsSetup),
  });
  const failure = sitesQuery.data?.failure ?? null;

  React.useEffect(() => {
    if (!failure) return;

    void queryClient.invalidateQueries({
      queryKey: ["gscConnection", projectId],
    });
    void queryClient.invalidateQueries({ queryKey: GRANT_STATUS_KEY });
  }, [failure, queryClient, projectId]);

  const setSiteMutation = useMutation({
    mutationFn: (siteUrl: string) =>
      setGscSite({ data: { projectId, siteUrl } }),
    onSuccess: () => {
      captureClientEvent("gsc:property_select");
      toast.success(intl.formatMessage({ id: "gsc.card.connectedToast" }));
      setPicking(false);
      void queryClient.invalidateQueries({ queryKey: connectionKey });
      void queryClient.invalidateQueries({ queryKey: GRANT_STATUS_KEY });
      // The Search Performance report caches {connected:false}; refresh it so
      // the page shows data right after connecting instead of the stale card.
      void queryClient.invalidateQueries({
        queryKey: ["searchPerformance", projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["searchPerformanceTable", projectId],
      });
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "common.error.default" }),
        ),
      ),
  });

  const disconnectMutation = useMutation({
    mutationFn: () => disconnectGsc({ data: { projectId } }),
    onSuccess: () => {
      toast.success(intl.formatMessage({ id: "gsc.card.disconnectedToast" }));
      setPicking(false);
      void queryClient.invalidateQueries({ queryKey: connectionKey });
      // Disconnect can drop the account-level grant server-side; keep the
      // shared grant-status cache (onboarding step + re-engagement nudge) honest.
      void queryClient.invalidateQueries({ queryKey: GRANT_STATUS_KEY });
      void queryClient.invalidateQueries({
        queryKey: ["searchPerformance", projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["searchPerformanceTable", projectId],
      });
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "common.error.default" }),
        ),
      ),
  });

  const handleConnect = () => void startGscLink(window.location.href);

  return (
    <IntegrationCard
      status={
        connectionQuery.isLoading
          ? undefined
          : selfHostedNeedsSetup
            ? "setup_required"
            : connected
              ? "connected"
              : "disconnected"
      }
    >
      {connectionQuery.isLoading ? (
        <SkeletonText
          lines={2}
          label={intl.formatMessage({ id: "gsc.card.checking" })}
        />
      ) : selfHostedNeedsSetup ? (
        <SelfHostedSetupWarning />
      ) : connected && !picking ? (
        <ConnectedState
          siteUrl={connection?.siteUrl ?? ""}
          connectedByEmail={connection?.connectedByEmail ?? null}
          onChange={() => {
            setSelectedSiteUrl(connection?.siteUrl ?? "");
            setPicking(true);
          }}
          onDisconnect={() => disconnectMutation.mutate()}
          disconnecting={disconnectMutation.isPending}
        />
      ) : showPicker ? (
        <SitePicker
          loading={sitesQuery.isLoading}
          failure={failure ?? (sitesQuery.isError ? "provider_error" : null)}
          sites={sitesQuery.data?.sites ?? []}
          selectedSiteUrl={selectedSiteUrl}
          onSelect={setSelectedSiteUrl}
          onSave={() =>
            selectedSiteUrl && setSiteMutation.mutate(selectedSiteUrl)
          }
          saving={setSiteMutation.isPending}
          onConnect={handleConnect}
          onRetry={() => void sitesQuery.refetch()}
          secondaryAction={
            connected
              ? {
                  label: intl.formatMessage({ id: "gsc.cancel" }),
                  onClick: () => setPicking(false),
                }
              : {
                  label: intl.formatMessage({ id: "gsc.disconnect" }),
                  destructive: true,
                  disabled: disconnectMutation.isPending,
                  onClick: () => disconnectMutation.mutate(),
                }
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {intl.formatMessage({ id: "gsc.card.pitch" })}
          </p>
          <Button
            variant="secondary"
            size="lg"
            icon={<GoogleGlyph />}
            onClick={handleConnect}
          >
            {intl.formatMessage({ id: "gsc.connectWithGoogle" })}
          </Button>
        </div>
      )}
    </IntegrationCard>
  );
}

type ConnectionStatus = "connected" | "disconnected" | "setup_required";

const STATUS: Record<
  ConnectionStatus,
  { messageId: MessageId; tone: BadgeTone }
> = {
  connected: { messageId: "gsc.card.status.connected", tone: "success" },
  disconnected: { messageId: "gsc.card.status.notConnected", tone: "neutral" },
  setup_required: {
    messageId: "gsc.card.status.setupRequired",
    tone: "warning",
  },
};

function IntegrationCard({
  status,
  children,
}: {
  status?: ConnectionStatus;
  children: React.ReactNode;
}) {
  const intl = useIntl();
  return (
    <Section
      title={intl.formatMessage({ id: "gsc.card.title" })}
      description={intl.formatMessage({ id: "gsc.card.subtitle" })}
      actions={
        status ? (
          <Badge dot tone={STATUS[status].tone}>
            {intl.formatMessage({ id: STATUS[status].messageId })}
          </Badge>
        ) : null
      }
    >
      {children}
    </Section>
  );
}

function ConnectedState({
  siteUrl,
  connectedByEmail,
  onChange,
  onDisconnect,
  disconnecting,
}: {
  siteUrl: string;
  connectedByEmail: string | null;
  onChange: () => void;
  onDisconnect: () => void;
  disconnecting: boolean;
}) {
  const intl = useIntl();
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-border pt-4">
      <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
          <GoogleGlyph className="size-[18px]" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium" title={siteUrl}>
            {siteUrl}
          </p>
          {connectedByEmail ? (
            <p className="truncate text-[13px] text-muted-foreground">
              {intl.formatMessage(
                { id: "gsc.connectedState.connectedBy" },
                { email: connectedByEmail },
              )}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={onChange}>
          {intl.formatMessage({ id: "gsc.connectedState.changeProperty" })}
        </Button>
        <Button
          variant="destructive"
          onClick={onDisconnect}
          loading={disconnecting}
        >
          {intl.formatMessage({ id: "gsc.disconnect" })}
        </Button>
      </div>
    </div>
  );
}
