import type { FormEvent } from "react";
import { Search } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { applyBillingMarkupUsd } from "@/shared/billing";
import { BRAND_LOOKUP_MAX_INPUT_LENGTH } from "@/types/schemas/ai-search";

/**
 * Field-tagged validation error. `messageId` is data, not prose: the card
 * resolves it (with `values`, when the message needs one) through the active
 * `IntlShape` at render time, so the error text always matches the reader's
 * locale even though the check that produced it lives in the parent page.
 */
export type BrandLookupValidationError = {
  field: "query" | "competitors";
  messageId: MessageId;
  values?: Record<string, string | number>;
};

type Props = {
  query: string;
  onQueryChange: (next: string) => void;
  competitors: string;
  onCompetitorsChange: (next: string) => void;
  onSubmit: (event: FormEvent) => void;
  isLoading: boolean;
  validationError: BrandLookupValidationError | null;
};

/**
 * One brand lookup = 6 DataForSEO calls (aggregated_metrics + top_pages +
 * mentions_search × 2 platforms). Rounded up with headroom because
 * mentions_search is row-priced at the full 100-row sample per platform.
 */
const BRAND_LOOKUP_RAW_COST_USD = 0.85;

/**
 * Adding competitors triggers 2 extra cross_aggregated_metrics calls (one per
 * platform). Measured live (Jun 2026) at $0.101 each — $0.202 total for a
 * 4-group comparison — via `pnpm billing:brand-lookup --competitors=...`. A
 * fixed estimate, marked up once at module load exactly like the base.
 */
const BRAND_LOOKUP_COMPETITOR_RAW_COST_USD = 0.2;

// Hosted customers are billed the marked-up USD; self-hosted users pay
// DataForSEO directly at the raw rate.
const BRAND_LOOKUP_DISPLAYED_COST_USD = isHostedClientAuthMode()
  ? applyBillingMarkupUsd(BRAND_LOOKUP_RAW_COST_USD)
  : BRAND_LOOKUP_RAW_COST_USD;
const BRAND_LOOKUP_COMPETITOR_DISPLAYED_COST_USD = isHostedClientAuthMode()
  ? applyBillingMarkupUsd(BRAND_LOOKUP_COMPETITOR_RAW_COST_USD)
  : BRAND_LOOKUP_COMPETITOR_RAW_COST_USD;

export function BrandLookupSearchCard({
  query,
  onQueryChange,
  competitors,
  onCompetitorsChange,
  onSubmit,
  isLoading,
  validationError,
}: Props) {
  const intl = useIntl();
  const errorFor = (field: BrandLookupValidationError["field"]) =>
    validationError?.field === field
      ? intl.formatMessage(
          { id: validationError.messageId },
          validationError.values,
        )
      : undefined;
  const formatUsd = (value: number) =>
    intl.formatNumber(value, { style: "currency", currency: "USD" });

  return (
    <form
      onSubmit={onSubmit}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <Field
          id="brand-lookup-query"
          label={<FormattedMessage id="aiBrandLookup.search.queryLabel" />}
          error={errorFor("query")}
        >
          <Input
            id="brand-lookup-query"
            size="lg"
            icon={<Search />}
            placeholder={intl.formatMessage({
              id: "aiBrandLookup.search.queryPlaceholder",
            })}
            value={query}
            maxLength={BRAND_LOOKUP_MAX_INPUT_LENGTH}
            onChange={(event) => onQueryChange(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
        <Field
          id="brand-lookup-competitors"
          label={
            <FormattedMessage id="aiBrandLookup.search.competitorsLabel" />
          }
          optional
          hint={<FormattedMessage id="aiBrandLookup.search.competitorsHelp" />}
          error={errorFor("competitors")}
        >
          <Input
            id="brand-lookup-competitors"
            size="lg"
            placeholder={intl.formatMessage({
              id: "aiBrandLookup.search.competitorsPlaceholder",
            })}
            value={competitors}
            onChange={(event) => onCompetitorsChange(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border bg-muted/30 px-5 py-3">
        <p className="text-[13px] text-muted-foreground tabular-nums">
          <FormattedMessage
            id="aiBrandLookup.search.costEstimate"
            values={{
              amount: (
                <span className="font-medium text-foreground">
                  {formatUsd(BRAND_LOOKUP_DISPLAYED_COST_USD)}
                </span>
              ),
            }}
          />
          {competitors.trim().length > 0 ? (
            <>
              {" "}
              <FormattedMessage
                id="aiBrandLookup.search.costEstimateCompetitors"
                values={{
                  amount: formatUsd(BRAND_LOOKUP_COMPETITOR_DISPLAYED_COST_USD),
                }}
              />
            </>
          ) : null}
        </p>
        <Button type="submit" size="lg" loading={isLoading}>
          <FormattedMessage
            id={
              isLoading
                ? "aiBrandLookup.search.submitLoading"
                : "aiBrandLookup.search.submit"
            }
          />
        </Button>
      </div>
    </form>
  );
}
