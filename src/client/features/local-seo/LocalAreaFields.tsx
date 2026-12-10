import { useId } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import {
  LOCAL_GRID_SIZES,
  LOCAL_SPACING_PRESETS,
  kmToUnit,
  unitToKm,
  type LocalDistanceUnit,
} from "@/shared/local-seo";
import { formatArea, formatDistance } from "./localSeoLabels";
import {
  draftCenter,
  moveCenter,
  type CenterDirection,
  type LocalTrackerDraft,
} from "./localTrackerDraft";

type Props = {
  draft: LocalTrackerDraft;
  onChange: (patch: Partial<LocalTrackerDraft>) => void;
};

const MOVES: {
  direction: CenterDirection;
  labelId: MessageId;
  icon: typeof ArrowUp;
}[] = [
  { direction: "north", labelId: "localSeo.form.move.north", icon: ArrowUp },
  { direction: "west", labelId: "localSeo.form.move.west", icon: ArrowLeft },
  { direction: "east", labelId: "localSeo.form.move.east", icon: ArrowRight },
  { direction: "south", labelId: "localSeo.form.move.south", icon: ArrowDown },
];

/** Closest preset in the new unit, so switching units keeps the area. */
function nearestPresetKm(spacingKm: number, unit: LocalDistanceUnit) {
  const value = kmToUnit(spacingKm, unit);
  const preset = LOCAL_SPACING_PRESETS[unit].reduce((best, candidate) =>
    Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best,
  );
  return unitToKm(preset, unit);
}

export function LocalAreaFields({ draft, onChange }: Props) {
  const intl = useIntl();
  const fieldId = useId();
  const center = draftCenter(draft);
  const unit = draft.distanceUnit;
  const presets = LOCAL_SPACING_PRESETS[unit];
  const currentPreset = presets.find(
    (preset) => Math.abs(unitToKm(preset, unit) - draft.spacingKm) < 0.001,
  );

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-semibold">
        <FormattedMessage id="localSeo.form.area.heading" />
      </legend>

      <div className="grid grid-cols-2 gap-3">
        <label htmlFor={`${fieldId}-1`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.latitude" />
          </span>
          <input
            id={`${fieldId}-1`}
            className="input input-bordered input-sm w-full font-mono"
            inputMode="decimal"
            value={draft.latitude}
            onChange={(event) => onChange({ latitude: event.target.value })}
            required
          />
        </label>
        <label htmlFor={`${fieldId}-2`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.longitude" />
          </span>
          <input
            id={`${fieldId}-2`}
            className="input input-bordered input-sm w-full font-mono"
            inputMode="decimal"
            value={draft.longitude}
            onChange={(event) => onChange({ longitude: event.target.value })}
            required
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-base-content/70">
          <FormattedMessage
            id="localSeo.form.move.label"
            values={{ step: formatDistance(intl, draft.spacingKm, unit) }}
          />
        </span>
        {MOVES.map(({ direction, labelId, icon: Icon }) => (
          <button
            key={direction}
            type="button"
            className="btn btn-xs btn-outline gap-1"
            disabled={!center}
            onClick={() => {
              if (!center) return;
              const moved = moveCenter(center, draft.spacingKm, direction);
              onChange({
                latitude: String(moved.latitude),
                longitude: String(moved.longitude),
              });
            }}
          >
            <Icon className="size-3" aria-hidden />
            <FormattedMessage id={labelId} />
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label htmlFor={`${fieldId}-3`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.gridSize" />
          </span>
          <select
            id={`${fieldId}-3`}
            className="select select-bordered select-sm w-full"
            value={draft.gridSize}
            onChange={(event) => {
              const size = Number(event.target.value);
              if (size === 3 || size === 5 || size === 7)
                onChange({ gridSize: size });
            }}
          >
            {LOCAL_GRID_SIZES.map((size) => (
              <option key={size} value={size}>
                {intl.formatMessage(
                  { id: "localSeo.form.gridSizeOption" },
                  { size, points: size * size },
                )}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={`${fieldId}-4`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.unit" />
          </span>
          <select
            id={`${fieldId}-4`}
            className="select select-bordered select-sm w-full"
            value={unit}
            onChange={(event) => {
              const next: LocalDistanceUnit =
                event.target.value === "mi" ? "mi" : "km";
              onChange({
                distanceUnit: next,
                spacingKm: nearestPresetKm(draft.spacingKm, next),
              });
            }}
          >
            <option value="km">
              {intl.formatMessage({ id: "localSeo.unit.km" })}
            </option>
            <option value="mi">
              {intl.formatMessage({ id: "localSeo.unit.mi" })}
            </option>
          </select>
        </label>
        <label htmlFor={`${fieldId}-5`} className="form-control">
          <span className="label-text mb-1 text-xs">
            <FormattedMessage id="localSeo.form.spacing" />
          </span>
          <select
            id={`${fieldId}-5`}
            className="select select-bordered select-sm w-full"
            value={currentPreset ?? ""}
            onChange={(event) =>
              onChange({
                spacingKm: unitToKm(Number(event.target.value), unit),
              })
            }
          >
            {currentPreset == null && (
              <option value="">
                {formatDistance(intl, draft.spacingKm, unit)}
              </option>
            )}
            {presets.map((preset) => (
              <option key={preset} value={preset}>
                {formatDistance(intl, unitToKm(preset, unit), unit)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-xs text-base-content/60">
        {formatArea(intl, draft, unit)}
        {" · "}
        <FormattedMessage
          id="localSeo.form.spacingBoth"
          values={{
            primary: formatDistance(intl, draft.spacingKm, unit),
            secondary: formatDistance(
              intl,
              draft.spacingKm,
              unit === "km" ? "mi" : "km",
            ),
          }}
        />
      </p>
    </fieldset>
  );
}
