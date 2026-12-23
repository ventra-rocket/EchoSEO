import { FormattedMessage, useIntl } from "react-intl";
import { Info } from "lucide-react";
import {
  LOCATIONS,
  SERP_LANGUAGE_OPTIONS,
} from "@/client/features/keywords/locations";
import { useSerpSource } from "@/client/features/access-gate/useSeoApiKeyStatus";
import { estimateRankCheckCredits } from "@/shared/rank-tracking";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

/** "United States · English": how a tracker's market reads in the UI. */
export function marketLabel(
  config: Pick<RankTrackingConfig, "locationCode" | "languageCode">,
): string {
  const language =
    SERP_LANGUAGE_OPTIONS.find((option) => option.code === config.languageCode)
      ?.label ?? config.languageCode;
  return `${LOCATIONS[config.locationCode] ?? config.locationCode} · ${language}`;
}

/**
 * An existing tracker's country and language, read-only: its history belongs
 * to that market, so tracking another one means adding a location.
 */
export function LockedMarketField({ config }: { config: RankTrackingConfig }) {
  return (
    <div className="form-control">
      <label className="label">
        <span className="label-text font-medium">
          <FormattedMessage id="rank.config.market.label" />
        </span>
      </label>
      <div className="text-sm">{marketLabel(config)}</div>
      <div className="mt-1.5 flex items-start gap-1.5 text-xs text-base-content/50">
        <Info className="size-3.5 shrink-0 mt-0.5" />
        <span>
          <FormattedMessage id="rank.config.market.lockedHint" />
        </span>
      </div>
    </div>
  );
}

/**
 * Whether the new location starts with the source tracker's keywords. Copied
 * keywords are checked right after the location is added, so the price of that
 * check is shown before the owner commits.
 */
export function CopyKeywordsField({
  source,
  keywordCount,
  checked,
  onChange,
  devices,
  serpDepth,
}: {
  source: RankTrackingConfig;
  keywordCount: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
  devices: RankTrackingConfig["devices"];
  serpDepth: number;
}) {
  const intl = useIntl();
  const serpSource = useSerpSource();
  if (keywordCount === 0) return null;
  const { costUsd } = estimateRankCheckCredits(
    keywordCount,
    devices,
    serpDepth,
    "live",
    serpSource,
  );
  return (
    <div className="form-control">
      <label className="label cursor-pointer justify-start gap-2 p-0">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="label-text">
          <FormattedMessage
            id="rank.config.addLocation.copyKeywords"
            values={{ count: keywordCount, market: marketLabel(source) }}
          />
        </span>
      </label>
      {checked && (
        <div className="mt-1.5 text-xs text-base-content/50">
          <FormattedMessage
            id="rank.config.addLocation.checkCost"
            values={{
              count: keywordCount,
              amount: intl.formatNumber(costUsd, {
                style: "currency",
                currency: "USD",
              }),
            }}
          />
        </div>
      )}
    </div>
  );
}
