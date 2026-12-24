import { RotateCcw } from "lucide-react";
import { useIntl } from "react-intl";
import { useId, type ReactNode } from "react";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { Select } from "@/client/ui/select";

/** Generic wrapper every filter bar renders inside: heading, active count, reset. */
export function FilterPanel({
  activeFilterCount,
  onReset,
  children,
}: {
  activeFilterCount: number;
  onReset: () => void;
  children: ReactNode;
}) {
  const intl = useIntl();
  return (
    <div className="space-y-4 border-b border-border bg-muted/30 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-medium">
            {intl.formatMessage({
              id: "audit.results.filters.refineResults",
            })}
          </p>
          {activeFilterCount > 0 ? (
            <Badge>
              {intl.formatMessage(
                { id: "audit.results.filters.activeCount" },
                { count: activeFilterCount },
              )}
            </Badge>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw />}
          onClick={onReset}
          disabled={activeFilterCount === 0}
        >
          {intl.formatMessage({ id: "audit.results.filters.clearAll" })}
        </Button>
      </div>
      {children}
    </div>
  );
}

export function TextFilter({
  label,
  value,
  placeholder,
  type = "text",
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  type?: "text" | "number";
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field id={id} label={label}>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function RangeFilter({
  label,
  min,
  max,
  onMinChange,
  onMaxChange,
}: {
  label: string;
  min: string;
  max: string;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
}) {
  const intl = useIntl();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <Input
          type="number"
          value={min}
          placeholder={intl.formatMessage({
            id: "audit.results.filters.min",
          })}
          aria-label={intl.formatMessage({ id: "audit.results.filters.min" })}
          onChange={(event) => onMinChange(event.target.value)}
        />
        <Input
          type="number"
          value={max}
          placeholder={intl.formatMessage({
            id: "audit.results.filters.max",
          })}
          aria-label={intl.formatMessage({ id: "audit.results.filters.max" })}
          onChange={(event) => onMaxChange(event.target.value)}
        />
      </div>
    </fieldset>
  );
}

export function SelectFilter<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<[T, string]>;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <Field id={id} label={label}>
      <Select
        id={id}
        value={value}
        onChange={(event) => {
          const selected = options.find(
            ([optionValue]) => optionValue === event.target.value,
          )?.[0];
          if (selected != null) onChange(selected);
        }}
        options={options.map(([optionValue, optionLabel]) => ({
          value: optionValue,
          label: optionLabel,
        }))}
      />
    </Field>
  );
}
