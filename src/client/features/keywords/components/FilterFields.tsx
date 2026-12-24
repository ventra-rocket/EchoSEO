import { useId } from "react";
import { useIntl } from "react-intl";
import { Input } from "@/client/ui/input";

/** A labelled pair of number boxes: from, to. */
export function FilterRange({
  label,
  min,
  max,
  onMinChange,
  onMaxChange,
  step,
  lowest = 0,
  highest,
}: {
  label: string;
  min: string;
  max: string;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
  step?: string;
  lowest?: number;
  highest?: number;
}) {
  const intl = useIntl();
  const labelId = useId();
  const minText = intl.formatMessage({ id: "keywordResearch.filters.min" });
  const maxText = intl.formatMessage({ id: "keywordResearch.filters.max" });
  const bounds = { type: "number", step, min: lowest, max: highest };
  return (
    <div role="group" aria-labelledby={labelId} className="min-w-0">
      <span id={labelId} className="mb-1.5 block text-[13px] font-medium">
        {label}
      </span>
      <div className="grid grid-cols-2 gap-2">
        <Input
          {...bounds}
          aria-label={`${label}: ${minText}`}
          placeholder={minText}
          value={min}
          onChange={(event) => onMinChange(event.target.value)}
        />
        <Input
          {...bounds}
          aria-label={`${label}: ${maxText}`}
          placeholder={maxText}
          value={max}
          onChange={(event) => onMaxChange(event.target.value)}
        />
      </div>
    </div>
  );
}
