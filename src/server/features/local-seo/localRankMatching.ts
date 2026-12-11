import { z } from "zod";

/** One Maps listing as stored on a point. */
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

/** What a tracker matches listings against. */
export type LocalTarget = {
  cid: string | null;
  businessName: string;
  domain: string | null;
};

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

function identityOf(listing: LocalListing) {
  if (listing.cid) return `cid:${listing.cid}`;
  if (listing.placeId) return `place:${listing.placeId}`;
  return `name:${normalizeBusinessName(listing.title)}|${listing.address ?? ""}`;
}

/**
 * The provider's Maps rows as listings, in its order. Sponsored rows (Maps
 * types them `maps_paid_item`) are kept and marked but never take a rank, so
 * an ad above the business does not push its rank down. Rows that are not
 * listings, or repeat one already seen, are dropped.
 */
export function parseMapsListings(items: unknown[]): LocalListing[] {
  const seen = new Set<string>();
  const listings: LocalListing[] = [];
  let unpaidRank = 0;
  for (const item of items) {
    const parsed = mapsItemSchema.safeParse(item);
    if (!parsed.success) continue;
    const row = parsed.data;
    const sponsored = row.type === "maps_paid_item" || row.is_paid === true;
    const listing: LocalListing = {
      rank: null,
      title: row.title,
      cid: row.cid == null || row.cid === "" ? null : String(row.cid),
      placeId: row.place_id || null,
      domain: row.domain ? normalizeDomainText(row.domain) : null,
      address: row.address || null,
      rating: row.rating?.value ?? null,
      reviews: row.rating?.votes_count ?? null,
      sponsored,
    };
    // An ad and the same business's organic listing are both kept: deduping
    // them together would drop the organic row behind its own ad.
    const identity = `${sponsored ? "ad" : "org"}|${identityOf(listing)}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    if (!sponsored) listing.rank = ++unpaidRank;
    listings.push(listing);
  }
  return listings;
}

/** Case-, width- and spacing-insensitive; otherwise exact. */
function normalizeBusinessName(name: string) {
  return name.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

function normalizeDomainText(domain: string) {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/^www\./, "");
}

function sameDomain(listingDomain: string | null, target: string) {
  if (!listingDomain) return false;
  const wanted = normalizeDomainText(target);
  return listingDomain === wanted || listingDomain.endsWith(`.${wanted}`);
}

/**
 * Whether a listing is the tracked business.
 *
 * A CID identifies the business on its own: when the tracker has one, a
 * listing with another (or no) CID is never the business, however alike the
 * names are — chains and look-alikes share names. Without a CID the name must
 * match exactly, and the website too when the tracker has a domain.
 */
export function isTargetListing(listing: LocalListing, target: LocalTarget) {
  if (listing.sponsored) return false;
  if (target.cid) return listing.cid === target.cid;
  if (
    normalizeBusinessName(listing.title) !==
    normalizeBusinessName(target.businessName)
  ) {
    return false;
  }
  return target.domain ? sameDomain(listing.domain, target.domain) : true;
}

/** The tracked business's unpaid rank in one point's listings, or null. */
export function findTargetRank(listings: LocalListing[], target: LocalTarget) {
  return (
    listings.find((listing) => isTargetListing(listing, target))?.rank ?? null
  );
}

export function competitorKey(listing: LocalListing) {
  return identityOf(listing);
}

const storedListingSchema = z.array(
  z.object({
    rank: z.number().nullable(),
    title: z.string(),
    cid: z.string().nullable(),
    placeId: z.string().nullable(),
    domain: z.string().nullable(),
    address: z.string().nullable(),
    rating: z.number().nullable(),
    reviews: z.number().nullable(),
    sponsored: z.boolean(),
  }),
);

/** Listings read back from a point row; an unreadable column reads as none. */
export function readStoredListings(json: string | null): LocalListing[] {
  if (!json) return [];
  try {
    const parsed = storedListingSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
