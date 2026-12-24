import { describe, expect, it } from "vitest";
import {
  parseMapsListings,
  type LocalListing,
} from "@/server/lib/seo-data/local-listings";
import {
  canRuleOutTarget,
  findTargetRank,
  isTargetListing,
  readStoredListings,
} from "./localRankMatching";

function item(overrides: Record<string, unknown> = {}) {
  return {
    type: "maps_search",
    title: "Acme Cafe",
    cid: "123",
    place_id: "ChIJ1",
    domain: "acme.example",
    address: "1 Main St",
    rating: { value: 4.5, votes_count: 20 },
    ...overrides,
  };
}

function listing(overrides: Partial<LocalListing> = {}): LocalListing {
  return {
    rank: 1,
    title: "Acme Cafe",
    cid: "123",
    placeId: "ChIJ1",
    domain: "acme.example",
    address: "1 Main St",
    rating: 4.5,
    reviews: 20,
    sponsored: false,
    ...overrides,
  };
}

describe("isTargetListing", () => {
  it("matches on cid and ignores the name entirely", () => {
    const target = {
      cid: "123",
      businessName: "Totally Other Name",
      domain: null,
    };

    expect(isTargetListing(listing(), target)).toBe(true);
  });

  it("never counts a similarly named business when a cid is given", () => {
    // Upstream #1258: a look-alike must not be read as the tracked business.
    const target = {
      cid: "123",
      businessName: "Acme Cafe",
      domain: "acme.example",
    };

    expect(
      isTargetListing(listing({ cid: "999", title: "Acme Cafe" }), target),
    ).toBe(false);
    expect(isTargetListing(listing({ cid: null }), target)).toBe(false);
  });

  it("falls back to an exact name match when no cid is tracked", () => {
    const target = { cid: null, businessName: "  acme CAFE ", domain: null };

    expect(isTargetListing(listing({ cid: null }), target)).toBe(true);
    expect(
      isTargetListing(listing({ title: "Acme Cafe Downtown" }), target),
    ).toBe(false);
  });

  it("requires the website too when the tracker names one", () => {
    const target = {
      cid: null,
      businessName: "Acme Cafe",
      domain: "acme.example",
    };

    expect(
      isTargetListing(listing({ domain: "shop.acme.example" }), target),
    ).toBe(true);
    expect(isTargetListing(listing({ domain: "other.example" }), target)).toBe(
      false,
    );
    expect(isTargetListing(listing({ domain: null }), target)).toBe(false);
  });

  it("never matches a sponsored listing", () => {
    const target = { cid: "123", businessName: "Acme Cafe", domain: null };

    expect(
      isTargetListing(listing({ sponsored: true, rank: null }), target),
    ).toBe(false);
  });
});

describe("findTargetRank", () => {
  it("returns the unpaid rank, counting no ads above it", () => {
    const listings = parseMapsListings([
      { type: "maps_paid_item", title: "Ad Cafe", cid: "9" },
      item({ title: "Rival", cid: "1", place_id: "p1" }),
      item({ title: "Acme Cafe", cid: "123", place_id: "p2" }),
    ]);

    expect(
      findTargetRank(listings, {
        cid: "123",
        businessName: "Acme",
        domain: null,
      }),
    ).toBe(2);
  });

  it("is null when the business is absent", () => {
    expect(
      findTargetRank(parseMapsListings([item({ cid: "1" })]), {
        cid: "123",
        businessName: "Acme Cafe",
        domain: null,
      }),
    ).toBeNull();
  });
});

describe("canRuleOutTarget", () => {
  const target = { cid: "123", businessName: "Acme Cafe", domain: null };

  it("needs a CID on every unpaid listing when the tracker matches by CID", () => {
    const other = listing({ cid: "9" });
    const unknown = listing({ cid: null });

    expect(canRuleOutTarget([other], target)).toBe(true);
    expect(canRuleOutTarget([], target)).toBe(true);
    expect(canRuleOutTarget([other, unknown], target)).toBe(false);
    expect(
      canRuleOutTarget([other, { ...unknown, sponsored: true }], target),
    ).toBe(true);
  });

  it("does not need one when the tracker matches by name", () => {
    expect(
      canRuleOutTarget([listing({ cid: null })], { ...target, cid: null }),
    ).toBe(true);
  });
});

describe("readStoredListings", () => {
  it("reads back what was stored and treats damaged JSON as none", () => {
    const stored = JSON.stringify([listing()]);

    expect(readStoredListings(stored)).toEqual([listing()]);
    expect(readStoredListings("{oops")).toEqual([]);
    expect(readStoredListings(JSON.stringify([{ title: "no rank" }]))).toEqual(
      [],
    );
    expect(readStoredListings(null)).toEqual([]);
  });
});
