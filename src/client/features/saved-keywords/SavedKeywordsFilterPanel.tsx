import { RotateCcw, X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { FilterRange } from "@/client/features/keywords/components/FilterFields";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { SURFACE } from "@/client/ui/field-class";
import { cn } from "@/client/ui/lib/utils";
import type { SavedKeywordsFilterForm } from "./useSavedKeywordsFilters";

export function SavedKeywordsFilterPanel({
  form,
  activeFilterCount,
  onReset,
}: {
  form: SavedKeywordsFilterForm;
  activeFilterCount: number;
  onReset: () => void;
}) {
  return (
    <div
      id="saved-keywords-filters"
      className="space-y-4 border-b border-border bg-muted/30 px-5 py-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TermsFilter
          form={form}
          name="include"
          labelId="saved.table.filter.include"
          placeholderId="saved.table.filter.includePlaceholder"
        />
        <TermsFilter
          form={form}
          name="exclude"
          labelId="saved.table.filter.exclude"
          placeholderId="saved.table.filter.excludePlaceholder"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <RangeFilter
          form={form}
          labelId="saved.table.filter.searchVolume"
          minName="minVol"
          maxName="maxVol"
        />
        <RangeFilter
          form={form}
          labelId="saved.table.filter.cpcUsd"
          minName="minCpc"
          maxName="maxCpc"
          step="0.01"
        />
        <RangeFilter
          form={form}
          labelId="saved.table.column.difficulty"
          minName="minKd"
          maxName="maxKd"
          highest={100}
        />
      </div>
      <Button
        variant="quiet"
        size="sm"
        icon={<RotateCcw />}
        onClick={onReset}
        disabled={activeFilterCount === 0}
      >
        <FormattedMessage id="keywordResearch.filters.clearFilters" />
      </Button>
    </div>
  );
}

function splitTerms(value: string): string[] {
  return value
    .split(/[,+]/)
    .map((term) => term.trim())
    .filter(Boolean);
}

/** Words as removable chips: Enter or a comma adds one, Backspace takes it back. */
function TermsFilter({
  form,
  name,
  labelId,
  placeholderId,
}: {
  form: SavedKeywordsFilterForm;
  name: "include" | "exclude";
  labelId: MessageId;
  placeholderId: MessageId;
}) {
  const intl = useIntl();
  const id = useId();
  const [draft, setDraft] = useState("");

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">
        <FormattedMessage id={labelId} />
      </label>
      <form.Field name={name}>
        {(field) => {
          const terms = splitTerms(field.state.value);
          const commit = (next: string[]) =>
            field.handleChange([...new Set(next)].join(", "));
          const addFromDraft = () => {
            const parsed = splitTerms(draft);
            if (parsed.length > 0) {
              commit([...terms, ...parsed]);
              setDraft("");
            }
          };
          const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              addFromDraft();
            } else if (
              event.key === "Backspace" &&
              draft.length === 0 &&
              terms.length > 0
            ) {
              commit(terms.slice(0, -1));
            }
          };
          return (
            <div
              className={cn(
                SURFACE,
                "flex min-h-8 flex-wrap items-center gap-1.5 rounded-[9px] px-1.5 py-1 focus-within:shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ring)_80%,transparent),0_0_0_4px_color-mix(in_srgb,var(--color-ring)_22%,transparent)] pointer-coarse:min-h-10",
              )}
            >
              {terms.map((term) => (
                <span
                  key={term}
                  className="inline-flex h-6 items-center gap-1 rounded-md bg-muted pr-1 pl-2 text-[12.5px] font-medium"
                >
                  {term}
                  <button
                    type="button"
                    className="grid size-4 cursor-pointer place-items-center rounded text-muted-foreground hover:text-foreground"
                    aria-label={intl.formatMessage(
                      { id: "saved.table.filter.removeTerm" },
                      { term },
                    )}
                    onClick={() =>
                      commit(terms.filter((existing) => existing !== term))
                    }
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <input
                id={id}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={addFromDraft}
                placeholder={
                  terms.length === 0
                    ? intl.formatMessage({ id: placeholderId })
                    : ""
                }
                className="h-6 min-w-24 flex-1 bg-transparent px-1.5 text-[13.5px] outline-none placeholder:text-muted-foreground"
              />
            </div>
          );
        }}
      </form.Field>
    </div>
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
  form: SavedKeywordsFilterForm;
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
