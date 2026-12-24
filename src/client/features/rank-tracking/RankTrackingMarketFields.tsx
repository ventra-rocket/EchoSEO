import { FormattedMessage, useIntl } from "react-intl";
import { Lock } from "lucide-react";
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
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium">
        <FormattedMessage id="rank.config.market.label" />
      </span>
      <p className="flex items-center gap-2 text-sm">
        <Lock className="size-3.5 text-muted-foreground" aria-hidden />
        {marketLabel(config)}
      </p>
      <p className="text-xs text-pretty text-muted-foreground">
        <FormattedMessage id="rank.config.market.lockedHint" />
      </p>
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
    <label className="flex cursor-pointer items-start gap-2.5">
      <input
        type="checkbox"
        className="checkbox checkbox-sm mt-0.5"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="font-medium">
          <FormattedMessage
            id="rank.config.addLocation.copyKeywords"
            values={{ count: keywordCount, market: marketLabel(source) }}
          />
        </span>
        {checked && (
          <span className="mt-0.5 block text-xs text-pretty text-muted-foreground">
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
          </span>
        )}
      </span>
    </label>
  );
}
