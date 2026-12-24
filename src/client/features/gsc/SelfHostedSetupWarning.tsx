import { useIntl } from "react-intl";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { Alert } from "@/client/ui/alert";
import { GSC_SELF_HOSTED_SETUP_DOCS_URL } from "@/shared/gsc";

/**
 * Shown in self-hosted deployments that haven't set GOOGLE_CLIENT_ID/SECRET yet
 * — in both the Integrations card and the onboarding step.
 */
export function SelfHostedSetupWarning() {
  const intl = useIntl();
  return (
    <Alert
      tone="warning"
      className="border-transparent bg-muted/60"
      title={intl.formatMessage({ id: "gsc.selfHosted.title" })}
    >
      <p>{intl.formatMessage({ id: "gsc.selfHosted.body" })}</p>
      <SafeExternalLink
        url={GSC_SELF_HOSTED_SETUP_DOCS_URL}
        label={intl.formatMessage({ id: "gsc.selfHosted.setupGuideLabel" })}
        className="mt-1.5 inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
      />
    </Alert>
  );
}
