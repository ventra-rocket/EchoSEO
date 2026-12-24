import { Check } from "lucide-react";
import { Fragment } from "react";
import { useIntl } from "react-intl";
import { Input } from "@/client/ui/input";
import { cn, focusRing } from "@/client/ui/lib/utils";

/**
 * A single-purpose picker used by every PostSignupOnboarding step: a grid of
 * toggle buttons, an optional nested follow-up picker shown under one
 * specific option (the client-site-count follow-up under "My clients"), and a
 * free-text input that appears once "Other" is selected.
 *
 * `options`/`followUp.options` carry already-localized `{ value, label }`
 * pairs (see `localizedOptions` in PostSignupOnboarding.tsx): `value` is the
 * canonical English string persisted to the DB and is what `selectedValues`,
 * `onToggle` and `showForValue` compare against; `label` is only what renders.
 */
export function OnboardingChoiceGroup({
  title,
  description,
  options,
  selectedValues,
  onToggle,
  otherValue,
  onOtherChange,
  multiple = false,
  maxSelections,
  followUp,
}: {
  title: string;
  description?: string;
  options: { value: string; label: string }[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  otherValue: string;
  onOtherChange: (value: string) => void;
  multiple?: boolean;
  maxSelections?: number;
  followUp?: {
    showForValue: string;
    label: string;
    options: { value: string; label: string }[];
    value: string;
    onChange: (value: string) => void;
  };
}) {
  const intl = useIntl();
  const isOtherSelected = selectedValues.includes("Other");
  const showFollowUp =
    followUp !== undefined && selectedValues.includes(followUp.showForValue);
  const atLimit =
    maxSelections !== undefined && selectedValues.length >= maxSelections;

  const otherPrompt = intl.formatMessage({
    id: multiple
      ? "onboarding.otherInput.placeholderMultiple"
      : "onboarding.otherInput.placeholderSingle",
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {options.map(({ value, label }) => {
          const selected = selectedValues.includes(value);
          const showFollowUpHere =
            showFollowUp && followUp?.showForValue === value;

          return (
            <Fragment key={value}>
              <button
                type="button"
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                  selected
                    ? "border-primary bg-primary/8"
                    : "border-border not-disabled:hover:bg-muted/60",
                  focusRing,
                )}
                aria-pressed={selected}
                disabled={atLimit && !selected}
                onClick={() => onToggle(value)}
              >
                <span
                  className={cn(
                    "grid size-4.5 shrink-0 place-items-center border",
                    multiple ? "rounded-[5px]" : "rounded-full",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-foreground/25",
                  )}
                  aria-hidden="true"
                >
                  {selected ? <Check className="size-3" /> : null}
                </span>
                <span className="min-w-0">{label}</span>
              </button>

              {showFollowUpHere && followUp ? (
                <div className="rounded-xl bg-muted/60 px-3.5 py-3 sm:order-last sm:col-span-2">
                  <p className="text-[13px] font-medium">{followUp.label}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {followUp.options.map((followUpOption) => {
                      const followUpSelected =
                        followUp.value === followUpOption.value;

                      return (
                        <button
                          key={followUpOption.value}
                          type="button"
                          className={cn(
                            "min-h-9 cursor-pointer rounded-lg border bg-card px-3.5 text-sm tabular-nums transition-colors",
                            followUpSelected
                              ? "border-primary font-medium text-primary"
                              : "border-border hover:bg-muted",
                            focusRing,
                          )}
                          aria-pressed={followUpSelected}
                          onClick={() =>
                            followUp.onChange(
                              followUpSelected ? "" : followUpOption.value,
                            )
                          }
                        >
                          {followUpOption.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </Fragment>
          );
        })}
      </div>

      {isOtherSelected ? (
        <Input
          type="text"
          size="lg"
          className="h-10"
          aria-label={otherPrompt}
          placeholder={otherPrompt}
          value={otherValue}
          onChange={(event) => onOtherChange(event.target.value)}
        />
      ) : null}
    </div>
  );
}
