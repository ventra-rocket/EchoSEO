import { Check } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Button } from "@/client/ui/button";

/** The plan the workspace is on: what upgrading adds, or a way to manage it. */
export function BillingPlanPanel({
  isFreePlan,
  price,
  onUpgrade,
  onManage,
}: {
  isFreePlan: boolean;
  /** The Base plan's monthly price, already formatted. */
  price: string;
  onUpgrade: () => void;
  onManage: () => void;
}) {
  const intl = useIntl();
  return (
    <Section
      title={intl.formatMessage({
        id: isFreePlan ? "billingPlans.plan.free" : "billingPlans.plan.base",
      })}
      actions={
        isFreePlan ? null : (
          <span className="text-sm tabular-nums">
            <FormattedMessage
              id="billingPlans.plan.priceLabel"
              values={{ amount: price }}
            />
          </span>
        )
      }
    >
      {isFreePlan ? (
        <div className="border-t border-border pt-4">
          <div className="flex items-baseline justify-between gap-4 text-sm font-medium">
            <FormattedMessage id="billingPlans.plan.base" />
            <span className="tabular-nums">
              <FormattedMessage
                id="billingPlans.plan.priceLabel"
                values={{ amount: price }}
              />
            </span>
          </div>
          <ul className="mt-3 space-y-2 text-[13px] text-muted-foreground">
            {(
              [
                "billingPlans.plan.featureAllAccess",
                "billingPlans.plan.featureCredits",
              ] as const
            ).map((id) => (
              <li key={id} className="flex gap-2">
                <Check
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden
                />
                <FormattedMessage id={id} values={{ amount: price }} />
              </li>
            ))}
          </ul>
          <Button size="lg" className="mt-5 w-full" onClick={onUpgrade}>
            <FormattedMessage id="billingPlans.plan.upgradeButton" />
          </Button>
        </div>
      ) : (
        <>
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={onManage}
          >
            <FormattedMessage id="billingPlans.plan.manageButton" />
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">
            <FormattedMessage id="billingPlans.footer.poweredByStripe" />
          </p>
        </>
      )}
    </Section>
  );
}
