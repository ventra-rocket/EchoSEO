import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { AccessGate } from "@/client/features/access-gate/AccessGate";
import { StatStripSkeleton } from "@/client/features/domain/components/StatStripSkeleton";
import { TableLoadingRows } from "@/client/features/domain/components/TableLoadingRows";
import { Alert } from "@/client/ui/alert";
import { Skeleton } from "@/client/ui/skeleton";

// EchoSEO's managed/hosted price for long-term backlinks access, quoted in
// the DataForSEO setup gate below.
const MANAGED_BACKLINKS_PRICE_USD = 10;

export function BacklinksSetupGate({
  errorMessage,
  isRefetching,
  onRetry,
}: {
  errorMessage: string | null;
  isRefetching: boolean;
  onRetry: () => void;
}) {
  const intl = useIntl();
  const priceDisplay = intl.formatNumber(MANAGED_BACKLINKS_PRICE_USD, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  return (
    <AccessGate
      title={intl.formatMessage({ id: "backlinksOverview.gate.title" })}
      bodyText={
        <FormattedMessage
          id="backlinksOverview.gate.body"
          values={{ price: priceDisplay }}
        />
      }
      helperText={
        <FormattedMessage
          id="backlinksOverview.gate.helper"
          values={{ link: <InlineManagedOpenSeoLink /> }}
        />
      }
      buttonLabel={intl.formatMessage({
        id: "backlinksOverview.gate.confirmButton",
      })}
      refetchingLabel={intl.formatMessage({
        id: "backlinksOverview.gate.confirming",
      })}
      externalUrl="https://app.dataforseo.com/api-access-subscriptions"
      externalLabel={intl.formatMessage({
        id: "backlinksOverview.gate.externalLabel",
      })}
      errorMessage={errorMessage}
      isRefetching={isRefetching}
      onRetry={onRetry}
    />
  );
}

export function BacklinksLoadingState() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <StatStripSkeleton count={4} />
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <Section key={index}>
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-2 h-3 w-56" />
            <Skeleton className="mt-5 h-52 w-full rounded-xl" />
          </Section>
        ))}
      </div>
      <Section flush>
        <div className="border-b border-border px-5 py-3">
          <Skeleton className="h-8 w-72 rounded-[10px]" />
        </div>
        <TableLoadingRows />
      </Section>
    </div>
  );
}

export function BacklinksErrorState({
  errorMessage,
  onRetry,
}: {
  errorMessage: string | null;
  onRetry: () => void;
}) {
  const intl = useIntl();
  return (
    <Alert
      tone="danger"
      title={intl.formatMessage({ id: "backlinksOverview.state.errorTitle" })}
      action={{
        label: intl.formatMessage({ id: "common.action.retry" }),
        onClick: onRetry,
      }}
    >
      {errorMessage ?? (
        <FormattedMessage id="backlinksOverview.state.errorFallback" />
      )}
    </Alert>
  );
}

function InlineManagedOpenSeoLink() {
  return (
    <a
      className="underline underline-offset-4 hover:text-foreground"
      href="https://echoseo.ventrarocket.vn/?utm_source=self_hosted_app&utm_medium=access_gate&utm_campaign=backlinks"
      target="_blank"
      rel="noreferrer"
    >
      <FormattedMessage id="backlinksOverview.gate.helperLink" />
    </a>
  );
}
