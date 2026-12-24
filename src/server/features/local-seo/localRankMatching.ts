import { z } from "zod";
import {
  normalizeBusinessName,
  normalizeDomainText,
  type LocalListing,
} from "@/server/lib/seo-data/local-listings";

/** What a tracker matches listings against. */
export type LocalTarget = {
  cid: string | null;
  businessName: string;
  domain: string | null;
};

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

/**
 * Whether "the business is not here" can be said of these listings. A listing
 * that came without a CID may be the tracked one, so with a CID to match, its
 * absence is only certain when every unpaid listing has one.
 */
export function canRuleOutTarget(
  listings: LocalListing[],
  target: LocalTarget,
) {
  return (
    !target.cid || listings.every((listing) => listing.sponsored || listing.cid)
  );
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
