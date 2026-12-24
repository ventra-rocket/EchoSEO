import { useState, type ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Info, Monitor, Smartphone } from "lucide-react";
import { useSerpSource } from "@/client/features/access-gate/useSeoApiKeyStatus";
import { Field } from "@/client/ui/input";
import {
  SegmentedControl,
  type SegmentedOption,
} from "@/client/ui/segmented-control";
import { Select } from "@/client/ui/select";
import { depthToPages, pagesToDepth } from "@/shared/rank-tracking";
import { maxSerpDepth } from "@/shared/serp-source";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { ScheduledRunsField } from "./ScheduledRunsField";
import { ScheduleTimeField } from "./ScheduleTimeField";
import type { ScheduleDraft } from "./scheduleTime";
import { DEVICE_SUMMARY_IDS, SCHEDULE_SUMMARY_IDS } from "./TrackerSummary";

const DEVICES = ["both", "desktop", "mobile"] as const;
const SCHEDULES = ["daily", "weekly", "monthly", "manual"] as const;

/** A labelled row of options, with room under it for what the choice means. */
function ChoiceField({
  label,
  options,
  value,
  onChange,
  children,
}: {
  label: string;
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium">{label}</span>
      <SegmentedControl
        className="w-full"
        aria-label={label}
        options={options}
        value={value}
        onValueChange={onChange}
      />
      {children}
    </div>
  );
}

/** What a choice costs, under its field. */
function CostHint({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
      <Info className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function DevicesField({
  devices,
  onChange,
}: {
  devices: RankTrackingConfig["devices"];
  onChange: (value: RankTrackingConfig["devices"]) => void;
}) {
  const intl = useIntl();
  return (
    <ChoiceField
      label={intl.formatMessage({ id: "rank.config.form.devicesLabel" })}
      options={DEVICES.map((value) => ({
        value,
        icon:
          value === "both" ? undefined : value === "desktop" ? (
            <Monitor />
          ) : (
            <Smartphone />
          ),
        label: intl.formatMessage({ id: DEVICE_SUMMARY_IDS[value] }),
      }))}
      value={devices}
      onChange={(value) => {
        const picked = DEVICES.find((device) => device === value);
        if (picked) onChange(picked);
      }}
    >
      <p className="text-xs text-pretty text-muted-foreground">
        <FormattedMessage id="rank.config.form.devicesHint" />
      </p>
      {devices === "both" && (
        <CostHint>
          <FormattedMessage id="rank.config.form.devicesBothInfo" />
        </CostHint>
      )}
    </ChoiceField>
  );
}

export function ScheduleFieldGroup({
  schedule,
  onScheduleChange,
  isEdit,
  scheduledEnabled,
  onScheduledEnabledChange,
  scheduleDraft,
  onScheduleDraftChange,
}: {
  schedule: RankTrackingConfig["scheduleInterval"];
  onScheduleChange: (value: RankTrackingConfig["scheduleInterval"]) => void;
  isEdit: boolean;
  scheduledEnabled: boolean;
  onScheduledEnabledChange: (value: boolean) => void;
  scheduleDraft: ScheduleDraft;
  onScheduleDraftChange: (draft: ScheduleDraft) => void;
}) {
  const intl = useIntl();
  return (
    <ChoiceField
      label={intl.formatMessage({ id: "rank.config.form.scheduleLabel" })}
      options={SCHEDULES.map((value) => ({
        value,
        label: intl.formatMessage({ id: SCHEDULE_SUMMARY_IDS[value] }),
      }))}
      value={schedule}
      onChange={(value) => {
        const picked = SCHEDULES.find((interval) => interval === value);
        if (picked) onScheduleChange(picked);
      }}
    >
      {schedule === "daily" && (
        <CostHint>
          <FormattedMessage id="rank.config.form.scheduleDailyInfo" />
        </CostHint>
      )}
      {schedule !== "manual" && (
        <ScheduleTimeField
          schedule={schedule}
          draft={scheduleDraft}
          onChange={onScheduleDraftChange}
        />
      )}
      <ScheduledRunsField
        isEdit={isEdit}
        schedule={schedule}
        enabled={scheduledEnabled}
        onChange={onScheduledEnabledChange}
      />
    </ChoiceField>
  );
}

/** The chosen depth, capped at what the search data source can read. */
export function useSerpDepth(initial: number) {
  const [chosen, setChosen] = useState(initial);
  const maxDepth = maxSerpDepth(useSerpSource());
  return {
    serpDepth: Math.min(chosen, maxDepth),
    maxDepth,
    onChange: setChosen,
  };
}

export function DepthField({
  serpDepth,
  maxDepth,
  onChange,
}: {
  serpDepth: number;
  maxDepth: number;
  onChange: (depth: number) => void;
}) {
  const intl = useIntl();
  return (
    <Field
      id="rank-config-depth"
      label={intl.formatMessage({ id: "rank.config.form.depthLabel" })}
      hint={
        // The hint prices ten pages, so it only fits a source that reads ten.
        maxDepth === 100
          ? intl.formatMessage({ id: "rank.config.form.depthHint" })
          : undefined
      }
    >
      <Select
        id="rank-config-depth"
        size="lg"
        value={String(depthToPages(serpDepth))}
        onChange={(e) => onChange(pagesToDepth(Number(e.target.value)))}
        options={Array.from(
          { length: depthToPages(maxDepth) },
          (_, i) => i + 1,
        ).map((pages) => ({
          value: String(pages),
          label: intl.formatMessage(
            { id: "rank.config.form.depthOption" },
            { pages, results: pages * 10 },
          ),
        }))}
      />
    </Field>
  );
}
