import { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  DEFAULT_POSITION_RANGE,
  type PositionRange,
} from "@/types/schemas/search-performance";

// Neighbouring bands share their edge: average positions are fractional, so
// 10.5 would otherwise fall between "4 to 10" and "11 to 20".
const PRESETS: PositionRange[] = [
  DEFAULT_POSITION_RANGE,
  { minPosition: 4, maxPosition: 10 },
  { minPosition: 10, maxPosition: 20 },
  { minPosition: 20, maxPosition: null },
];

const CUSTOM = "custom";

/** Null when the draft is not a valid band. An empty maximum leaves it open. */
export function parsePositionRange(
  min: string,
  max: string,
): PositionRange | null {
  const minPosition = min.trim() === "" ? 1 : Number(min);
  const maxPosition = max.trim() === "" ? null : Number(max);
  if (!(minPosition >= 1)) return null;
  if (maxPosition !== null && !(maxPosition >= minPosition)) return null;
  return { minPosition, maxPosition };
}

export function PositionRangeSelect({
  range,
  onChange,
}: {
  range: PositionRange;
  onChange: (range: PositionRange) => void;
}) {
  const intl = useIntl();
  const presetIndex = PRESETS.findIndex(
    (preset) =>
      preset.minPosition === range.minPosition &&
      preset.maxPosition === range.maxPosition,
  );
  const [editing, setEditing] = useState(false);
  const custom = editing || presetIndex === -1;

  return (
    <>
      <select
        className="select select-bordered select-sm w-auto"
        aria-label={intl.formatMessage({ id: "searchPerf.position.label" })}
        value={custom ? CUSTOM : presetIndex}
        onChange={(event) => {
          const preset = PRESETS[Number(event.target.value)];
          setEditing(!preset);
          if (preset) onChange(preset);
        }}
      >
        {PRESETS.map(({ minPosition, maxPosition }, index) => (
          <option key={minPosition} value={index}>
            {maxPosition === null
              ? intl.formatMessage(
                  { id: "searchPerf.position.from" },
                  { min: minPosition },
                )
              : intl.formatMessage(
                  { id: "searchPerf.position.range" },
                  { min: minPosition, max: maxPosition },
                )}
          </option>
        ))}
        <option value={CUSTOM}>
          {intl.formatMessage({ id: "searchPerf.position.custom" })}
        </option>
      </select>
      {custom ? <CustomRangeForm range={range} onApply={onChange} /> : null}
    </>
  );
}

function CustomRangeForm({
  range,
  onApply,
}: {
  range: PositionRange;
  onApply: (range: PositionRange) => void;
}) {
  const intl = useIntl();
  const [min, setMin] = useState(String(range.minPosition));
  const [max, setMax] = useState(
    range.maxPosition === null ? "" : String(range.maxPosition),
  );
  const parsed = parsePositionRange(min, max);

  return (
    <form
      className="flex flex-wrap items-center gap-2 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsed) onApply(parsed);
      }}
    >
      <label className="flex items-center gap-1.5">
        <FormattedMessage id="searchPerf.position.min" />
        <input
          type="number"
          min={1}
          step="any"
          className="input input-bordered input-sm w-20"
          value={min}
          onChange={(event) => setMin(event.target.value)}
        />
      </label>
      <label className="flex items-center gap-1.5">
        <FormattedMessage id="searchPerf.position.max" />
        <input
          type="number"
          min={1}
          step="any"
          className="input input-bordered input-sm w-32"
          placeholder={intl.formatMessage({ id: "searchPerf.position.noMax" })}
          value={max}
          onChange={(event) => setMax(event.target.value)}
        />
      </label>
      <button
        type="submit"
        className="btn btn-primary btn-sm"
        disabled={!parsed}
      >
        <FormattedMessage id="searchPerf.position.apply" />
      </button>
      {parsed ? null : (
        <span role="alert" className="text-error">
          <FormattedMessage id="searchPerf.position.invalid" />
        </span>
      )}
    </form>
  );
}
