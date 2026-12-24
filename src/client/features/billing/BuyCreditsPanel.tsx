import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { parseTopUpAmount } from "@/client/features/billing/HostedBillingContentUtils";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";

export function BuyCreditsPanel({
  amount,
  onAmountChange,
  prefix,
  suffix,
  min,
  max,
  onBuy,
}: {
  /** What was typed, kept by the page so a failed checkout does not lose it. */
  amount: string;
  onAmountChange: (amount: string) => void;
  /** The currency symbol before or after the digits, by locale. */
  prefix: string;
  suffix: string;
  min: string;
  max: string;
  onBuy: (amountUsd: number) => void;
}) {
  const intl = useIntl();
  const { isValid, parsed } = parseTopUpAmount(amount);
  const rangeHint = intl.formatMessage(
    { id: "billingPlans.topup.rangeHint" },
    { min, max },
  );
  return (
    <Section
      title={intl.formatMessage({ id: "billingPlans.topup.title" })}
      description={intl.formatMessage({
        id: "billingPlans.topup.description",
      })}
    >
      <form
        className="space-y-4 pt-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (isValid) onBuy(parsed);
        }}
      >
        <Field
          id="top-up-amount"
          label={intl.formatMessage({ id: "billingPlans.topup.amount" })}
          hint={rangeHint}
          error={amount.trim() !== "" && !isValid ? rangeHint : undefined}
        >
          <Input
            id="top-up-amount"
            type="number"
            size="lg"
            min={10}
            max={99}
            step={1}
            inputMode="numeric"
            prefix={prefix.trim()}
            suffix={suffix.trim()}
            value={amount}
            onChange={(event) => onAmountChange(event.target.value)}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!isValid}>
          <FormattedMessage id="billingPlans.topup.buyButton" />
        </Button>
      </form>
    </Section>
  );
}
