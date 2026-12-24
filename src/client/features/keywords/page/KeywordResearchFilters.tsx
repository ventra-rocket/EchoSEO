import { RotateCcw } from "lucide-react";
import { useId } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { FilterRange } from "@/client/features/keywords/components/FilterFields";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import type { KeywordResearchControllerState } from "./types";

type FiltersForm = KeywordResearchControllerState["filtersForm"];

function TermsFilter({
  form,
  name,
  labelId,
  placeholderId,
}: {
  form: FiltersForm;
  name: "include" | "exclude";
  labelId: MessageId;
  placeholderId: MessageId;
}) {
  const intl = useIntl();
  const id = useId();
  return (
    <form.Field name={name}>
      {(field) => (
        <Field id={id} label={intl.formatMessage({ id: labelId })}>
          <Input
            id={id}
            placeholder={intl.formatMessage({ id: placeholderId })}
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
          />
        </Field>
      )}
    </form.Field>
  );
}

function RangeFilter({
  form,
  labelId,
  minName,
  maxName,
  step,
  highest,
}: {
  form: FiltersForm;
  labelId: MessageId;
  minName: "minVol" | "minCpc" | "minKd";
  maxName: "maxVol" | "maxCpc" | "maxKd";
  step?: string;
  highest?: number;
}) {
  const intl = useIntl();
  return (
    <form.Field name={minName}>
      {(min) => (
        <form.Field name={maxName}>
          {(max) => (
            <FilterRange
              label={intl.formatMessage({ id: labelId })}
              min={min.state.value}
              max={max.state.value}
              onMinChange={min.handleChange}
              onMaxChange={max.handleChange}
              step={step}
              highest={highest}
            />
          )}
        </form.Field>
      )}
    </form.Field>
  );
}

export function KeywordResearchFilters({
  controller,
}: {
  controller: KeywordResearchControllerState;
}) {
  const { activeFilterCount, filtersForm } = controller;
  return (
    <div
      id="keyword-research-filters"
      className="space-y-4 border-b border-border bg-muted/30 px-5 py-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TermsFilter
          form={filtersForm}
          name="include"
          labelId="keywordResearch.filters.includeLabel"
          placeholderId="keywordResearch.filters.includePlaceholder"
        />
        <TermsFilter
          form={filtersForm}
          name="exclude"
          labelId="keywordResearch.filters.excludeLabel"
          placeholderId="keywordResearch.filters.excludePlaceholder"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <RangeFilter
          form={filtersForm}
          labelId="keywordResearch.filters.searchVolume"
          minName="minVol"
          maxName="maxVol"
        />
        <RangeFilter
          form={filtersForm}
          labelId="keywordResearch.filters.cpcUsd"
          minName="minCpc"
          maxName="maxCpc"
          step="0.01"
        />
        <RangeFilter
          form={filtersForm}
          labelId="keywordResearch.filters.difficulty"
          minName="minKd"
          maxName="maxKd"
          highest={100}
        />
      </div>
      <Button
        variant="quiet"
        size="sm"
        icon={<RotateCcw />}
        onClick={controller.resetFilters}
        disabled={activeFilterCount === 0}
      >
        <FormattedMessage id="keywordResearch.filters.clearFilters" />
      </Button>
    </div>
  );
}
