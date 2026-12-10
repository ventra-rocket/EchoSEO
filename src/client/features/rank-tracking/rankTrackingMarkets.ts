import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

type MarketConfig = Pick<
  RankTrackingConfig,
  "id" | "domain" | "locationCode" | "languageCode"
>;

/**
 * Whether a tracker needs its language named to be told apart: only when the
 * same domain is also tracked in the same country in another language.
 * Otherwise the language is noise next to the country.
 */
export function needsLanguageLabel(
  config: MarketConfig,
  all: readonly MarketConfig[],
): boolean {
  return all.some(
    (other) =>
      other.domain === config.domain &&
      other.locationCode === config.locationCode &&
      other.languageCode !== config.languageCode,
  );
}
