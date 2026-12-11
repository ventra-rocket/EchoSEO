import { LOCATIONS } from "@/client/features/keywords/locations";

/**
 * A google.com search URL for the results page a rank check reads: the same
 * keyword, interface language and country. `pws=0` turns off personalised
 * results; Google can still vary results by device, account and time, so the
 * page is a spot check, not the checked SERP itself.
 */
export function googleSerpUrl(
  keyword: string,
  market: { locationCode: number; languageCode: string },
): string {
  const params = new URLSearchParams({ q: keyword, hl: market.languageCode });
  const country = LOCATIONS[market.locationCode];
  if (country) params.set("gl", country.toLowerCase());
  params.set("pws", "0");
  return `https://www.google.com/search?${params.toString()}`;
}
