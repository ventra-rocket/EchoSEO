import type { IntlShape } from "react-intl";
import { sortBy } from "remeda";
import { WORLDWIDE } from "@/shared/link-index-format";
import type { LinkProfile } from "@/shared/link-profile";

type Popularity = LinkProfile["popularity"];

export function worldBucket(popularity: Popularity): number | null {
  return (
    popularity.find((entry) => entry.country === WORLDWIDE)?.bucket ?? null
  );
}

/** Best countries first; the reader's own country wins a tie. */
export function countryBuckets(
  intl: Pick<IntlShape, "locale">,
  popularity: Popularity,
): Array<{ name: string; bucket: number }> {
  const own = intl.locale.startsWith("vi") ? "vn" : "";
  const names = new Intl.DisplayNames(intl.locale, { type: "region" });
  return sortBy(
    popularity.filter((entry) => entry.country !== WORLDWIDE),
    (entry) => entry.bucket,
    (entry) => entry.country !== own,
    (entry) => entry.country,
  ).map((entry) => ({
    name: names.of(entry.country.toUpperCase()) ?? entry.country,
    bucket: entry.bucket,
  }));
}
