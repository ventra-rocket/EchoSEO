import { z } from "zod";

/** One Google Maps search at one coordinate, whichever source makes it. */
export type MapsSearchInput = {
  keyword: string;
  /** `latitude,longitude,<zoom>z` */
  coordinate: string;
  languageCode: string;
  countryCode: string;
};

/** One Maps listing, in the shape every source returns and a point stores. */
export type LocalListing = {
  /** Position among unpaid listings; null for a sponsored one. */
  rank: number | null;
  title: string;
  cid: string | null;
  placeId: string | null;
  domain: string | null;
  address: string | null;
  rating: number | null;
  reviews: number | null;
  sponsored: boolean;
};

/** Case-, width- and spacing-insensitive; otherwise exact. */
export function normalizeBusinessName(name: string) {
  return name.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

export function normalizeDomainText(domain: string) {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/^www\./, "");
}

/** What makes two listings the same business. */
export function listingIdentity(listing: Omit<LocalListing, "rank">) {
  if (listing.cid) return `cid:${listing.cid}`;
  if (listing.placeId) return `place:${listing.placeId}`;
  return `name:${normalizeBusinessName(listing.title)}|${listing.address ?? ""}`;
}

/**
 * Numbers a source's rows in the order it returned them. Sponsored rows are
 * kept and marked but never take a rank, so an ad above the business does not
 * push its rank down. A row that repeats one already seen is dropped.
 */
export function rankListings(
  rows: Omit<LocalListing, "rank">[],
): LocalListing[] {
  const seen = new Set<string>();
  const listings: LocalListing[] = [];
  let unpaidRank = 0;
  for (const row of rows) {
    // An ad and the same business's organic listing are both kept: deduping
    // them together would drop the organic row behind its own ad.
    const identity = `${row.sponsored ? "ad" : "org"}|${listingIdentity(row)}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    listings.push({
      ...row,
      rank: row.sponsored ? null : ++unpaidRank,
      domain: row.domain ? normalizeDomainText(row.domain) : null,
    });
  }
  return listings;
}

const mapsItemSchema = z.object({
  type: z.enum(["maps_search", "maps_paid_item"]),
  title: z.string().min(1),
  cid: z.union([z.string(), z.number()]).nullish(),
  place_id: z.string().nullish(),
  domain: z.string().nullish(),
  address: z.string().nullish(),
  is_paid: z.boolean().nullish(),
  rating: z
    .object({
      value: z.number().nullish(),
      votes_count: z.number().nullish(),
    })
    .nullish(),
});

/**
 * DataForSEO's Maps rows as listings. It types ads `maps_paid_item`. Rows that
 * are not listings are dropped.
 */
export function parseMapsListings(items: unknown[]): LocalListing[] {
  return rankListings(
    items.flatMap((item) => {
      const parsed = mapsItemSchema.safeParse(item);
      if (!parsed.success) return [];
      const row = parsed.data;
      return [
        {
          title: row.title,
          cid: row.cid == null || row.cid === "" ? null : String(row.cid),
          placeId: row.place_id || null,
          domain: row.domain || null,
          address: row.address || null,
          rating: row.rating?.value ?? null,
          reviews: row.rating?.votes_count ?? null,
          sponsored: row.type === "maps_paid_item" || row.is_paid === true,
        },
      ];
    }),
  );
}
