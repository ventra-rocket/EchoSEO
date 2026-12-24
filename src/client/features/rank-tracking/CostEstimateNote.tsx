import { FormattedMessage, useIntl } from "react-intl";
import { useSerpSource } from "@/client/features/access-gate/useSeoApiKeyStatus";
import { estimateRankCheckCredits } from "@/shared/rank-tracking";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

type Props = {
  devices: RankTrackingConfig["devices"];
  serpDepth: number;
  schedule: RankTrackingConfig["scheduleInterval"];
};

/**
 * Shows what the settings above will cost before the owner commits to them.
 *
 * Every knob in the config form moves the price — devices double it, depth
 * multiplies it, and the interval decides how often it recurs — so the estimate
 * re-reads all three rather than caching a number that would drift.
 */
export function CostEstimateNote({ devices, serpDepth, schedule }: Props) {
  const intl = useIntl();
  const serpSource = useSerpSource();
  // Scheduled checks run through the cheaper task queue; manual configs only
  // ever pay the live price.
  const { costUsd: costPerKeyword } = estimateRankCheckCredits(
    1,
    devices,
    serpDepth,
    schedule === "manual" ? "live" : "queued",
    serpSource,
  );
  const checksPerMonth =
    schedule === "daily" ? 30 : schedule === "weekly" ? 4 : 1;

  return (
    <div className="space-y-1 rounded-xl bg-muted/60 px-4 py-3 text-[13px] text-muted-foreground">
      <div>
        <FormattedMessage
          id="rank.config.costNote.perKeyword"
          values={{
            amount: (
              <span className="font-semibold text-foreground tabular-nums">
                {intl.formatNumber(costPerKeyword, {
                  style: "currency",
                  currency: "USD",
                  minimumFractionDigits: 4,
                  maximumFractionDigits: 4,
                })}
              </span>
            ),
          }}
        />
      </div>
      {schedule !== "manual" && (
        <div>
          <FormattedMessage
            id="rank.config.costNote.monthlyEstimate"
            values={{
              amount: (
                <span className="font-semibold text-foreground tabular-nums">
                  {intl.formatNumber(costPerKeyword * 50 * checksPerMonth, {
                    style: "currency",
                    currency: "USD",
                  })}
                </span>
              ),
            }}
          />
        </div>
      )}
      <div className="text-xs text-pretty">
        <FormattedMessage id="rank.config.costNote.extraRead" />
      </div>
    </div>
  );
}
