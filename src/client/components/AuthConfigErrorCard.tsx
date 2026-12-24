import { ShieldAlert } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { Section } from "@/client/components/Page";
import { Alert } from "@/client/ui/alert";
import { Button, buttonClass } from "@/client/ui/button";

const README_CLOUDFLARE_ACCESS_URL =
  "https://github.com/ventra-rocket/EchoSEO/blob/main/docs/SELF_HOSTING_CLOUDFLARE.md";

type AuthConfigErrorCardProps = {
  message: string;
  onRetry?: () => void;
};

export function AuthConfigErrorCard({
  message,
  onRetry,
}: AuthConfigErrorCardProps) {
  return (
    <Section
      className="w-full max-w-2xl"
      title={
        <span className="flex items-center gap-2">
          <ShieldAlert className="size-5 shrink-0 text-error" aria-hidden />
          <FormattedMessage id="common.auth.config.title" />
        </span>
      }
    >
      <div className="space-y-4">
        <Alert tone="danger">{message}</Alert>

        <p className="text-sm text-muted-foreground">
          <FormattedMessage
            id="common.auth.config.instructions"
            values={{
              authMode: <code className="mx-1">AUTH_MODE</code>,
              teamDomain: <code className="mx-1">TEAM_DOMAIN</code>,
              policyAud: <code className="mx-1">POLICY_AUD</code>,
              betterAuthSecret: (
                <code className="mx-1">BETTER_AUTH_SECRET</code>
              ),
              betterAuthUrl: <code className="ml-1">BETTER_AUTH_URL</code>,
            }}
          />
        </p>

        <div className="flex flex-wrap justify-end gap-2">
          {onRetry ? (
            <Button variant="ghost" onClick={onRetry}>
              <FormattedMessage id="common.action.retry" />
            </Button>
          ) : null}
          <a
            className={buttonClass()}
            href={README_CLOUDFLARE_ACCESS_URL}
            target="_blank"
            rel="noreferrer"
          >
            <FormattedMessage id="common.action.openSetupGuide" />
          </a>
        </div>
      </div>
    </Section>
  );
}
