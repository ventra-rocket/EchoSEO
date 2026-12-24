import { useEffect } from "react";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Button } from "@/client/ui/button";
import { getSignInHref, getSignInHrefForLocation } from "@/lib/auth-redirect";
import { isHostedClientAuthMode } from "@/lib/auth-mode";

type UnauthenticatedErrorCardProps = {
  message: string;
  onRetry?: () => void;
};

export function UnauthenticatedErrorCard({
  message,
  onRetry,
}: UnauthenticatedErrorCardProps) {
  const intl = useIntl();
  const isHostedMode = isHostedClientAuthMode();
  const signInHref =
    typeof window === "undefined"
      ? getSignInHref("/")
      : getSignInHrefForLocation(window.location);

  useEffect(() => {
    if (typeof window === "undefined" || !isHostedMode) {
      return;
    }

    window.location.replace(signInHref);
  }, [isHostedMode, signInHref]);

  if (isHostedMode) {
    return null;
  }

  return (
    <Section
      className="w-full max-w-md"
      title={intl.formatMessage({ id: "common.auth.required.title" })}
    >
      <div className="space-y-4 text-sm text-muted-foreground">
        <p>{message}</p>
        <p>
          {intl.formatMessage({
            id: "common.auth.required.externalInstructions",
          })}
        </p>
        {onRetry ? (
          <div className="flex justify-end">
            <Button onClick={onRetry}>
              {intl.formatMessage({ id: "common.action.retry" })}
            </Button>
          </div>
        ) : null}
      </div>
    </Section>
  );
}
