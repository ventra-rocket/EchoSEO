import { useId } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { Select } from "@/client/ui/select";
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
    <fieldset className="flex flex-col gap-4 border-t border-border pt-5">
      <legend className="float-left w-full text-sm font-semibold">
        <FormattedMessage id="localSeo.form.area.heading" />
      </legend>

      <div className="grid grid-cols-2 gap-4">
        <Field
          id={`${fieldId}-1`}
          label={intl.formatMessage({ id: "localSeo.form.latitude" })}
          required
        >
          <Input
            id={`${fieldId}-1`}
            inputMode="decimal"
            value={draft.latitude}
            onChange={(event) => onChange({ latitude: event.target.value })}
            required
          />
        </Field>
        <Field
          id={`${fieldId}-2`}
          label={intl.formatMessage({ id: "localSeo.form.longitude" })}
          required
        >
          <Input
            id={`${fieldId}-2`}
            inputMode="decimal"
            value={draft.longitude}
            onChange={(event) => onChange({ longitude: event.target.value })}
            required
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13px] text-muted-foreground">
          <FormattedMessage
            id="localSeo.form.move.label"
            values={{ step: formatDistance(intl, draft.spacingKm, unit) }}
          />
        </span>
        {MOVES.map(({ direction, labelId, icon: Icon }) => (
          <Button
            key={direction}
            variant="secondary"
            size="sm"
            icon={<Icon />}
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
            <FormattedMessage id={labelId} />
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field
          id={`${fieldId}-3`}
          label={intl.formatMessage({ id: "localSeo.form.gridSize" })}
        >
          <Select
            id={`${fieldId}-3`}
            value={String(draft.gridSize)}
            onChange={(event) => {
              const size = Number(event.target.value);
              if (size === 3 || size === 5 || size === 7)
                onChange({ gridSize: size });
            }}
            options={LOCAL_GRID_SIZES.map((size) => ({
              value: String(size),
              label: intl.formatMessage(
                { id: "localSeo.form.gridSizeOption" },
                { size, points: size * size },
              ),
            }))}
          />
        </Field>
        <Field
          id={`${fieldId}-5`}
          label={intl.formatMessage({ id: "localSeo.form.spacing" })}
        >
          <Select
            id={`${fieldId}-5`}
            value={currentPreset == null ? "" : String(currentPreset)}
            placeholder={
              currentPreset == null
                ? formatDistance(intl, draft.spacingKm, unit)
                : undefined
            }
            onChange={(event) =>
              onChange({
                spacingKm: unitToKm(Number(event.target.value), unit),
              })
            }
            options={presets.map((preset) => ({
              value: String(preset),
              label: formatDistance(intl, unitToKm(preset, unit), unit),
            }))}
          />
        </Field>
        <Field
          id={`${fieldId}-4`}
          label={intl.formatMessage({ id: "localSeo.form.unit" })}
        >
          <Select
            id={`${fieldId}-4`}
            value={unit}
            onChange={(event) => {
              const next: LocalDistanceUnit =
                event.target.value === "mi" ? "mi" : "km";
              onChange({
                distanceUnit: next,
                spacingKm: nearestPresetKm(draft.spacingKm, next),
              });
            }}
            options={[
              {
                value: "km",
                label: intl.formatMessage({ id: "localSeo.unit.km" }),
              },
              {
                value: "mi",
                label: intl.formatMessage({ id: "localSeo.unit.mi" }),
              },
            ]}
          />
        </Field>
      </div>

      <p className="text-xs text-muted-foreground">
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
