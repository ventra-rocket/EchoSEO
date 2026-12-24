import { Info } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { Switch } from "@/client/ui/switch";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

type Props = {
  isEdit: boolean;
  schedule: RankTrackingConfig["scheduleInterval"];
  enabled: boolean;
  onChange: (enabled: boolean) => void;
};

/**
 * Opt-in control for the scheduled rank-check cron.
 *
 * A config carries an interval *and* a separate `scheduledEnabled` flag, and the
 * cron only picks up configs whose flag is on. Without this control the Schedule
 * dropdown reads as a promise the product never keeps: a config starts opted
 * out, so "Weekly" would sit there never running. Automatic checks also spend
 * the organization's own DataForSEO key unattended, which is why turning them on
 * stays a deliberate act rather than a side effect of picking an interval.
 *
 * A manual config has no schedule to run, so the control has nothing to say.
 */
export function ScheduledRunsField({
  isEdit,
  schedule,
  enabled,
  onChange,
}: Props) {
  if (schedule === "manual") return null;

  // Creating a config always starts opted out, so the toggle would be a
  // decision the save can't carry. Say so instead of showing a dead control.
  if (!isEdit) {
    return (
      <p className="flex items-start gap-1.5 text-xs text-pretty text-muted-foreground">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        <span>
          <FormattedMessage id="rank.config.scheduledRuns.createHint" />
        </span>
      </p>
    );
  }

  return (
    <div className="mt-1.5">
      <Switch
        checked={enabled}
        onCheckedChange={onChange}
        label={
          <span className="font-medium">
            <FormattedMessage id="rank.config.scheduledRuns.toggleLabel" />
          </span>
        }
      />
      <p className="mt-1.5 text-xs text-pretty text-muted-foreground">
        <FormattedMessage
          id={
            enabled
              ? "rank.config.scheduledRuns.enabledHint"
              : "rank.config.scheduledRuns.disabledHint"
          }
        />
      </p>
    </div>
  );
}
