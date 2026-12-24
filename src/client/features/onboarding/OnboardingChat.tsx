import { useMutation, useQuery } from "@tanstack/react-query";
import { AutumnProvider } from "autumn-js/react";
import { useState } from "react";
import { Globe, TriangleAlert } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { DEFAULT_LOCATION_CODE } from "@/shared/keyword-locations";
import { LocationSelect } from "@/client/components/LocationSelect";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Field, Input } from "@/client/ui/input";
import { Spinner } from "@/client/ui/spinner";
import { useSession } from "@/lib/auth-client";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { saveOnboardingSite } from "@/serverFunctions/onboardingChat";
import { OnboardingAccountMenu } from "./OnboardingAccountMenu";
import { OnboardingChatConversation } from "./OnboardingChatConversation";
import {
  invalidateOnboardingChatState,
  onboardingChatStateQueryOptions,
} from "./onboardingChatQueries";

// Full-viewport chat surface. Breaks out of the centered, padded AuthPageShell
// with `fixed inset-0` so the chat fills the screen. There's no header bar —
// the strategy's first message carries the context — and inner content is
// constrained to a narrow column for comfortable reading width.
function StrategyShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 flex flex-col bg-background">{children}</div>
  );
}

export function OnboardingChat() {
  const intl = useIntl();
  const stateQuery = useQuery(onboardingChatStateQueryOptions());
  const { data: session } = useSession();
  const accountMenu = <OnboardingAccountMenu email={session?.user?.email} />;

  if (stateQuery.isError) {
    return (
      <StrategyShell>
        <Empty
          className="flex-1"
          icon={<TriangleAlert />}
          title={getLocalizedErrorMessage(
            intl,
            stateQuery.error,
            intl.formatMessage({ id: "onboardingChat.shell.loadError" }),
          )}
          actions={
            <Button size="lg" onClick={() => void stateQuery.refetch()}>
              <FormattedMessage id="common.action.retry" />
            </Button>
          }
        />
      </StrategyShell>
    );
  }

  if (!stateQuery.data) {
    return (
      <StrategyShell>
        <div className="flex flex-1 items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
          <Spinner label="" />
          <FormattedMessage id="onboardingChat.shell.loading" />
        </div>
      </StrategyShell>
    );
  }

  const { projectId, domain } = stateQuery.data;

  return (
    <StrategyShell>
      {accountMenu}
      {!domain ? (
        <SiteForm projectId={projectId} />
      ) : (
        <AutumnProvider>
          <OnboardingChatConversation projectId={projectId} domain={domain} />
        </AutumnProvider>
      )}
    </StrategyShell>
  );
}

function SiteForm({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const [domain, setDomain] = useState("");
  const [locationCode, setLocationCode] = useState(DEFAULT_LOCATION_CODE);

  const save = useMutation({
    mutationFn: () =>
      saveOnboardingSite({ data: { projectId, domain, locationCode } }),
    onSuccess: invalidateOnboardingChatState,
  });

  return (
    <div className="flex flex-1 overflow-y-auto p-4 sm:p-6">
      <form
        className="m-auto w-full max-w-md space-y-7 py-12"
        onSubmit={(event) => {
          event.preventDefault();
          if (domain.trim()) {
            save.mutate();
          }
        }}
      >
        <div className="text-center">
          <EchoSeoLogo className="mx-auto size-10" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-balance">
            <FormattedMessage id="onboardingChat.siteForm.title" />
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-balance text-muted-foreground">
            <FormattedMessage id="onboardingChat.siteForm.subtitle" />
          </p>
        </div>

        <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <Field
            id="onboarding-domain"
            label={intl.formatMessage({
              id: "onboardingChat.siteForm.domainLabel",
            })}
          >
            <Input
              id="onboarding-domain"
              type="text"
              size="lg"
              className="h-10"
              icon={<Globe />}
              placeholder={intl.formatMessage({
                id: "onboardingChat.siteForm.domainPlaceholder",
              })}
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
            />
          </Field>

          <label className="block space-y-1.5">
            <span className="block text-[13px] font-medium">
              <FormattedMessage id="onboardingChat.siteForm.locationLabel" />
            </span>
            <LocationSelect value={locationCode} onChange={setLocationCode} />
          </label>

          {save.isError ? (
            <Alert tone="danger">
              {getLocalizedErrorMessage(
                intl,
                save.error,
                intl.formatMessage({
                  id: "onboardingChat.siteForm.saveErrorDefault",
                }),
              )}
            </Alert>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className="h-10 w-full"
            disabled={!domain.trim() || save.isPending}
          >
            <FormattedMessage
              id={
                save.isPending
                  ? "onboardingChat.siteForm.saving"
                  : "onboardingChat.siteForm.submit"
              }
            />
          </Button>
        </div>
      </form>
    </div>
  );
}
