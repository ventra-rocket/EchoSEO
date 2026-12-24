import { createFileRoute, notFound } from "@tanstack/react-router";
import { AutumnProvider, useCustomer } from "autumn-js/react";
import { CreditCard } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page } from "@/client/components/Page";
import { StatStrip, type Stat } from "@/client/components/StatStrip";
import { useSession } from "@/lib/auth-client";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { getStoredRedditAttribution } from "@/client/lib/reddit-attribution";
import { BillingUsageChart } from "@/client/features/billing/BillingUsageChart";
import { BillingFeatureBreakdown } from "@/client/features/billing/BillingFeatureBreakdown";
import { BillingPlanPanel } from "@/client/features/billing/BillingPlanPanel";
import { BuyCreditsPanel } from "@/client/features/billing/BuyCreditsPanel";
import { formatBillingAmounts } from "@/client/features/billing/HostedBillingContentUtils";
import { getBillingRouteState } from "@/client/features/billing/route-state";
import { getCustomerPlanStatus } from "@/client/features/billing/plan-detection";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Skeleton } from "@/client/ui/skeleton";
import { Spinner } from "@/client/ui/spinner";
import {
  AUTUMN_PAID_PLAN_ID,
  AUTUMN_SEO_DATA_BALANCE_FEATURE_ID,
  LOW_CREDITS_THRESHOLD_USD,
  AUTUMN_SEO_DATA_CREDITS_PER_USD,
  AUTUMN_SEO_DATA_TOP_UP_PLAN_ID,
  AUTUMN_SEO_DATA_TOPUP_BALANCE_FEATURE_ID,
  autumnSeoDataCreditsToUsd,
} from "@/shared/billing";
import { captureRedditConversionEvent } from "@/serverFunctions/redditConversions";

export const Route = createFileRoute("/_app/billing")({
  beforeLoad: () => {
    if (!isHostedClientAuthMode()) {
      throw notFound();
    }
  },
  component: BillingPage,
});

function BillingPage() {
  return (
    <AutumnProvider>
      <BillingPageContent />
    </AutumnProvider>
  );
}

/** The frame every state of the page sits in, so it never jumps. */
function BillingFrame({ children }: { children: ReactNode }) {
  const intl = useIntl();
  return (
    <Page title={intl.formatMessage({ id: "billingPlans.page.title" })}>
      {children}
    </Page>
  );
}

function BillingLoading() {
  return (
    <BillingFrame>
      <Skeleton className="h-24 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
    </BillingFrame>
  );
}

function BillingLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const intl = useIntl();
  return (
    <BillingFrame>
      <Empty
        bordered
        size="lg"
        icon={<CreditCard />}
        title={intl.formatMessage({ id: "billingPlans.error.title" })}
        description={getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "billingPlans.error.loadFailed" }),
        )}
        actions={
          <Button variant="secondary" size="lg" onClick={onRetry}>
            <FormattedMessage id="common.action.retry" />
          </Button>
        }
      />
    </BillingFrame>
  );
}

function BillingRedirecting() {
  return (
    <div
      role="status"
      className="flex h-full items-center justify-center gap-2.5 text-sm text-muted-foreground"
    >
      <Spinner className="size-4" label="" />
      <FormattedMessage id="billingPlans.pending.redirectingStripe" />
    </div>
  );
}

function BillingPageContent() {
  const intl = useIntl();
  const { data: session, isPending: isSessionPending } = useSession();
  const [topUpAmount, setTopUpAmount] = useState("20");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const customerQuery = useCustomer({
    queryOptions: {
      enabled: Boolean(session?.user?.id),
    },
  });

  const planStatus = getCustomerPlanStatus(customerQuery.data);
  const isFreePlan = planStatus === "free";
  const billingRouteState = getBillingRouteState({
    hasSession: Boolean(session?.user?.id),
    isSessionPending,
    isCustomerLoading: customerQuery.isLoading,
    isCustomerError: customerQuery.isError,
  });

  const monthlyRemaining = autumnSeoDataCreditsToUsd(
    customerQuery.data?.balances?.[AUTUMN_SEO_DATA_BALANCE_FEATURE_ID]
      ?.remaining ?? 0,
  );
  const topUpRemaining = autumnSeoDataCreditsToUsd(
    customerQuery.data?.balances?.[AUTUMN_SEO_DATA_TOPUP_BALANCE_FEATURE_ID]
      ?.remaining ?? 0,
  );
  const totalRemaining = monthlyRemaining + topUpRemaining;

  const checkoutCompleted =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("checkout") === "success";

  useEffect(() => {
    if (!checkoutCompleted || billingRouteState !== "ready") return;

    const attribution = getStoredRedditAttribution();
    if (!attribution) return;

    void captureRedditConversionEvent({
      data: { attribution, eventType: "PURCHASE" },
    });
  }, [billingRouteState, checkoutCompleted]);

  if (billingRouteState === "loading") {
    return <BillingLoading />;
  }

  if (billingRouteState === "error") {
    return (
      <BillingLoadError
        error={customerQuery.error}
        onRetry={() => {
          void customerQuery.refetch();
        }}
      />
    );
  }

  async function runAction(
    callback: () => Promise<unknown>,
    fallbackMessage: string,
  ) {
    setError(null);
    setIsPending(true);
    try {
      await callback();
      await customerQuery.refetch();
    } catch (err) {
      setError(getLocalizedErrorMessage(intl, err, fallbackMessage));
    } finally {
      setIsPending(false);
    }
  }

  if (isPending) {
    return <BillingRedirecting />;
  }

  const {
    priceDisplay,
    totalRemainingDisplay,
    monthlyRemainingDisplay,
    topUpRemainingDisplay,
    topUpPrefix,
    topUpSuffix,
    topUpMinDisplay,
    topUpMaxDisplay,
  } = formatBillingAmounts(intl, {
    totalRemaining,
    monthlyRemaining,
    topUpRemaining,
  });

  const balances: Stat[] = [
    {
      label: intl.formatMessage({ id: "billingPlans.credits.total" }),
      value: totalRemainingDisplay,
    },
  ];
  if (!isFreePlan) {
    balances.push(
      {
        label: intl.formatMessage({ id: "billingPlans.credits.monthly" }),
        value: monthlyRemainingDisplay,
      },
      {
        label: intl.formatMessage({ id: "billingPlans.credits.topup" }),
        value: topUpRemainingDisplay,
      },
    );
  }

  return (
    <BillingFrame>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {totalRemaining <= 0 ? (
        <Alert tone="danger">
          <FormattedMessage
            id={
              isFreePlan
                ? "billingPlans.credits.outOfCreditsFree"
                : "billingPlans.credits.outOfCreditsPaid"
            }
          />
        </Alert>
      ) : totalRemaining < LOW_CREDITS_THRESHOLD_USD ? (
        <Alert tone="warning">
          <FormattedMessage
            id={
              isFreePlan
                ? "billingPlans.credits.lowFree"
                : "billingPlans.credits.lowPaid"
            }
            values={{ amount: priceDisplay }}
          />
        </Alert>
      ) : null}

      <StatStrip
        label={intl.formatMessage({ id: "billingPlans.credits.total" })}
        className={isFreePlan ? "grid-cols-1" : undefined}
        stats={balances}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6 max-lg:order-last">
          <BillingUsageChart />
          <BillingFeatureBreakdown />
        </div>
        <div className="min-w-0 space-y-6">
          {/* Topping up needs a paid plan. */}
          {isFreePlan ? null : (
            <BuyCreditsPanel
              amount={topUpAmount}
              onAmountChange={setTopUpAmount}
              prefix={topUpPrefix}
              suffix={topUpSuffix}
              min={topUpMinDisplay}
              max={topUpMaxDisplay}
              onBuy={(amountUsd) =>
                void runAction(
                  () =>
                    customerQuery.attach({
                      planId: AUTUMN_SEO_DATA_TOP_UP_PLAN_ID,
                      redirectMode: "always",
                      successUrl: window.location.href,
                      featureQuantities: [
                        {
                          featureId: AUTUMN_SEO_DATA_TOPUP_BALANCE_FEATURE_ID,
                          quantity: Math.round(
                            amountUsd * AUTUMN_SEO_DATA_CREDITS_PER_USD,
                          ),
                        },
                      ],
                    }),
                  intl.formatMessage({
                    id: "billingPlans.checkout.startError",
                  }),
                )
              }
            />
          )}
          <BillingPlanPanel
            isFreePlan={isFreePlan}
            price={priceDisplay}
            onUpgrade={() =>
              void runAction(
                () =>
                  customerQuery.attach({
                    planId: AUTUMN_PAID_PLAN_ID,
                    redirectMode: "always",
                    successUrl: `${window.location.origin}${window.location.pathname}?checkout=success`,
                  }),
                intl.formatMessage({ id: "billingPlans.checkout.startError" }),
              )
            }
            onManage={() =>
              void runAction(
                () =>
                  customerQuery.openCustomerPortal({
                    returnUrl: window.location.href,
                  }),
                intl.formatMessage({ id: "billingPlans.portal.openError" }),
              )
            }
          />
        </div>
      </div>
    </BillingFrame>
  );
}
