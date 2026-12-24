import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import { SelfHostedSetupWarning } from "@/client/features/gsc/SelfHostedSetupWarning";
import { SitePicker } from "@/client/features/gsc/SitePicker";
import { startGscLink } from "@/client/features/gsc/startGscLink";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Spinner } from "@/client/ui/spinner";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import {
  getGscConnection,
  listGscSites,
  setGscSite,
} from "@/serverFunctions/gsc";
import { getProjects } from "@/serverFunctions/projects";

/**
 * Onboarding step for connecting Google Search Console: link the account-level
 * OAuth grant, then bind a verified property to the user's first project —
 * the same binding the project's Integrations page does — so it's done in one
 * place.
 */
export function SearchConsoleOnboardingStep() {
  const intl = useIntl();
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
  });
  const projectId = projectsQuery.data?.[0]?.id;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight">
        {intl.formatMessage({ id: "onboarding.gscStep.title" })}
      </h2>

      {projectId ? <GscConnect projectId={projectId} /> : <Checking />}

      <p className="text-[13px] leading-relaxed text-pretty text-muted-foreground">
        {intl.formatMessage({ id: "onboarding.gscStep.disclaimer" })}
      </p>
    </div>
  );
}

/** Connect + pick-a-property flow, scoped to a known project. */
function GscConnect({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [selectedSiteUrl, setSelectedSiteUrl] = React.useState("");

  const connectionKey = ["gscConnection", projectId];
  const connectionQuery = useQuery({
    queryKey: connectionKey,
    queryFn: () => getGscConnection({ data: { projectId } }),
  });
  const connection = connectionQuery.data;
  const connected = Boolean(connection?.connected);
  const hasGrant = Boolean(connection?.currentUserHasGrant);
  const needsSetup =
    connectionQuery.isSuccess && !connection?.googleOAuthConfigured;

  const sitesQuery = useQuery({
    queryKey: ["gscSites", projectId],
    queryFn: () => listGscSites({ data: { projectId } }),
    enabled: hasGrant && !connected && !needsSetup,
  });
  const failure = sitesQuery.data?.failure ?? null;

  React.useEffect(() => {
    if (!failure) return;

    void queryClient.invalidateQueries({
      queryKey: ["gscConnection", projectId],
    });
  }, [failure, queryClient, projectId]);

  const setSiteMutation = useMutation({
    mutationFn: (siteUrl: string) =>
      setGscSite({ data: { projectId, siteUrl } }),
    onSuccess: () => {
      captureClientEvent("gsc:property_select");
      void queryClient.invalidateQueries({ queryKey: connectionKey });
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "onboarding.gscStep.saveError" }),
        ),
      ),
  });

  const handleConnect = () => {
    captureClientEvent("onboarding:gsc_connect_clicked");
    void startGscLink(window.location.href);
  };

  if (connectionQuery.isLoading) return <Checking />;

  if (needsSetup) {
    return <SelfHostedSetupWarning />;
  }

  if (connected) {
    return (
      <Alert tone="success">
        <FormattedMessage
          id="onboarding.gscStep.connected"
          values={{
            siteUrl: connection?.siteUrl,
            mono: (chunks) => (
              <span className="font-medium break-all">{chunks}</span>
            ),
          }}
        />
      </Alert>
    );
  }

  if (hasGrant) {
    return (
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
      />
    );
  }

  return (
    <Button
      variant="secondary"
      size="lg"
      className="h-10 max-sm:w-full"
      icon={<GoogleGlyph />}
      onClick={handleConnect}
    >
      {intl.formatMessage({ id: "gsc.connectWithGoogle" })}
    </Button>
  );
}

function Checking() {
  const intl = useIntl();
  return (
    <div className="flex h-10 items-center gap-2 text-sm text-muted-foreground">
      <Spinner label="" />
      {intl.formatMessage({ id: "gsc.card.checking" })}
    </div>
  );
}
