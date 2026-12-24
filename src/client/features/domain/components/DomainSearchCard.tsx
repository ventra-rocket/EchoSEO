import type { FormEvent } from "react";
import { Globe } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { getFieldError, getFormError } from "@/client/lib/forms";
import type { DomainOverviewControlsForm } from "@/client/features/domain/DomainOverviewPage";
import { toSortMode } from "@/client/features/domain/utils";
import type { DomainSortMode } from "@/client/features/domain/types";
import { LABS_LOCATION_OPTIONS } from "@/client/features/keywords/locations";
import { LocationSelect } from "@/client/components/LocationSelect";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Input } from "@/client/ui/input";
import { Select } from "@/client/ui/select";

const SORT_OPTIONS: { value: DomainSortMode; labelId: MessageId }[] = [
  { value: "rank", labelId: "domainOverview.search.sort.rank" },
  { value: "traffic", labelId: "domainOverview.search.sort.traffic" },
  { value: "volume", labelId: "domainOverview.search.sort.volume" },
  { value: "score", labelId: "domainOverview.search.sort.score" },
  { value: "cpc", labelId: "domainOverview.search.sort.cpc" },
];

type Props = {
  controlsForm: DomainOverviewControlsForm;
  isLoading: boolean;
  onSubmit: (event: FormEvent) => void;
  onSortChange: (sort: DomainSortMode) => void;
  onLocationChange: (locationCode: number) => void;
};

export function DomainSearchCard({
  controlsForm,
  isLoading,
  onSubmit,
  onSortChange,
  onLocationChange,
}: Props) {
  const intl = useIntl();
  const domainLabel = intl.formatMessage({
    id: "domainOverview.search.domainPlaceholder",
  });
  return (
    <Section>
      <form
        className="grid grid-cols-2 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_11rem_14rem_auto]"
        onSubmit={onSubmit}
      >
        <controlsForm.Field name="domain">
          {(field) => {
            const domainError = getFieldError(field.state.meta.errors);

            return (
              <div className="col-span-2 lg:col-span-1">
                <Input
                  size="lg"
                  icon={<Globe />}
                  inputMode="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={domainLabel}
                  aria-label={domainLabel}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  invalid={Boolean(domainError)}
                  aria-describedby={
                    domainError ? "domain-input-error" : undefined
                  }
                />
                {domainError ? (
                  <p
                    id="domain-input-error"
                    className="mt-1.5 text-[13px] text-error"
                  >
                    {domainError}
                  </p>
                ) : null}
              </div>
            );
          }}
        </controlsForm.Field>

        <controlsForm.Field name="locationCode">
          {(field) => (
            <LocationSelect
              value={field.state.value}
              options={LABS_LOCATION_OPTIONS}
              className="min-w-0 [&>button]:h-9 [&>button]:rounded-[10px] [&>button]:text-sm pointer-coarse:[&>button]:h-11"
              onChange={(code) => {
                field.handleChange(code);
                onLocationChange(code);
              }}
            />
          )}
        </controlsForm.Field>

        <controlsForm.Field name="sort">
          {(field) => (
            <Select
              size="lg"
              aria-label={intl.formatMessage({
                id: "domainOverview.search.sortLabel",
              })}
              value={field.state.value}
              options={SORT_OPTIONS.map(({ value, labelId }) => ({
                value,
                label: intl.formatMessage({ id: labelId }),
              }))}
              onChange={(event) => {
                const next = toSortMode(event.target.value) ?? "traffic";
                field.handleChange(next);
                onSortChange(next);
              }}
            />
          )}
        </controlsForm.Field>

        <controlsForm.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button
              type="submit"
              size="lg"
              className="col-span-2 lg:col-span-1"
              loading={isLoading || isSubmitting}
            >
              {isLoading || isSubmitting ? (
                <FormattedMessage id="domainOverview.search.submitting" />
              ) : (
                <FormattedMessage id="domainOverview.search.submit" />
              )}
            </Button>
          )}
        </controlsForm.Subscribe>
      </form>

      <label className="mt-3.5 flex w-fit cursor-pointer items-center gap-2 text-[13.5px]">
        <controlsForm.Field name="subdomains">
          {(field) => (
            <input
              type="checkbox"
              className="checkbox checkbox-sm"
              checked={field.state.value}
              onChange={(event) => field.handleChange(event.target.checked)}
            />
          )}
        </controlsForm.Field>
        <FormattedMessage id="domainOverview.search.includeSubdomains" />
      </label>

      <controlsForm.Subscribe selector={(state) => state.errorMap.onSubmit}>
        {(submitError) => {
          const errorMessage = getFormError(submitError);

          return errorMessage ? (
            <Alert tone="danger" className="mt-4">
              {errorMessage}
            </Alert>
          ) : null;
        }}
      </controlsForm.Subscribe>
    </Section>
  );
}
