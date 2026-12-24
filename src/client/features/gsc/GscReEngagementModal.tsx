import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { GoogleGlyph } from "@/client/features/gsc/GoogleGlyph";
import { startGscLink } from "@/client/features/gsc/startGscLink";
import { onboardingAnswersQueryOptions } from "@/client/features/onboarding/onboardingModel";
import { captureClientEvent } from "@/client/lib/posthog";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { getGscGrantStatus } from "@/serverFunctions/gsc";
import { dismissGscNudge } from "@/serverFunctions/onboarding";

/**
 * One-time re-engagement prompt nudging users who finished onboarding *before*
 * the Search Console step existed to connect GSC. Hosted-only because this is
 * a hosted onboarding re-engagement nudge. Shows once — server-persisted
 * dismissal means it never reappears after the user connects or dismisses, on
 * any device.
 */
export function GscReEngagementModal({
  projectId,
}: {
  projectId: string | null;
}) {
  const intl = useIntl();
  const hosted = isHostedClientAuthMode();
  const queryClient = useQueryClient();
  const [closed, setClosed] = React.useState(false);
  const shownRef = React.useRef(false);

  const onboardingQuery = useQuery({
    ...onboardingAnswersQueryOptions(),
    enabled: hosted,
  });
  const grantQuery = useQuery({
    queryKey: ["gscGrantStatus"],
    queryFn: () => getGscGrantStatus(),
    enabled: hosted,
  });

  const dismissMutation = useMutation({
    mutationFn: () => dismissGscNudge(),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["onboardingAnswers"] });
    },
  });

  // Legacy users — those who finished onboarding before it included the Search
  // Console step — have no gscNudgeDismissedAt set, so they're the only ones who
  // see this. Anyone who completes current onboarding gets it stamped (they
  // already saw that step), and dismissing/connecting clears it too.
  const eligible =
    hosted &&
    !closed &&
    onboardingQuery.isSuccess &&
    grantQuery.isSuccess &&
    Boolean(onboardingQuery.data?.completedAt) &&
    !onboardingQuery.data?.gscNudgeDismissedAt &&
    !grantQuery.data?.connected;

  React.useEffect(() => {
    if (eligible && !shownRef.current) {
      shownRef.current = true;
      captureClientEvent("gsc:nudge_shown");
    }
  }, [eligible]);

  if (!eligible) return null;

  function persistDismiss() {
    setClosed(true);
    dismissMutation.mutate();
  }

  function handleDismiss() {
    captureClientEvent("gsc:nudge_dismissed");
    persistDismiss();
  }

  function handleConnect() {
    captureClientEvent("gsc:nudge_connect_clicked");
    // Resolve the nudge up front: the user is leaving for Google's consent
    // screen, and on return they'll either have a grant (which suppresses this
    // anyway) or have abandoned it — neither case should re-nag.
    persistDismiss();
    // Land them on the project's settings page so they can pick a property
    // right after granting access (the grant alone has no property bound yet).
    const callbackURL = projectId
      ? `${window.location.origin}/p/${projectId}/settings#search-console`
      : window.location.href;
    void startGscLink(callbackURL);
  }

  return (
    <Dialog
      open
      sheet
      onOpenChange={handleDismiss}
      title={intl.formatMessage({ id: "gsc.reEngagement.title" })}
      description={intl.formatMessage({ id: "gsc.reEngagement.body" })}
      footer={
        <>
          <Button variant="ghost" onClick={handleDismiss}>
            {intl.formatMessage({ id: "gsc.reEngagement.maybeLater" })}
          </Button>
          <Button
            variant="secondary"
            icon={<GoogleGlyph />}
            onClick={handleConnect}
          >
            {intl.formatMessage({ id: "gsc.connectWithGoogle" })}
          </Button>
        </>
      }
    />
  );
}
