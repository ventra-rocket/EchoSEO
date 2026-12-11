import { describe, expect, it } from "vitest";
import {
  findTargetRank,
  isTargetListing,
  parseMapsListings,
  readStoredListings,
  type LocalListing,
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

describe("parseMapsListings", () => {
  it("ranks unpaid listings in order and leaves ads unranked", () => {
    const listings = parseMapsListings([
      item({ type: "maps_paid_item", title: "Promoted Cafe", cid: "999" }),
      item({ title: "First Cafe", cid: "1", place_id: "p1" }),
      item({ title: "Second Cafe", cid: "2", place_id: "p2" }),
    ]);

    expect(listings.map((row) => [row.title, row.rank, row.sponsored])).toEqual(
      [
        ["Promoted Cafe", null, true],
        ["First Cafe", 1, false],
        ["Second Cafe", 2, false],
      ],
    );
  });

  it("keeps the organic listing of a business that also bought an ad", () => {
    const listings = parseMapsListings([
      item({ type: "maps_paid_item", title: "Acme Cafe", cid: "123" }),
      item({ title: "Acme Cafe", cid: "123" }),
      item({ title: "Rival Cafe", cid: "1", place_id: "p1" }),
    ]);

    expect(listings.map((row) => [row.cid, row.rank, row.sponsored])).toEqual([
      ["123", null, true],
      ["123", 1, false],
      ["1", 2, false],
    ]);
    expect(
      findTargetRank(listings, {
        cid: "123",
        businessName: "Acme",
        domain: null,
      }),
    ).toBe(1);
  });

  it("marks a Local Finder ad through is_paid", () => {
    const [ad, organic] = parseMapsListings([
      item({ title: "Paid Cafe", cid: "9", is_paid: true }),
      item({ title: "Organic Cafe", cid: "8" }),
    ]);

    expect(ad).toMatchObject({ sponsored: true, rank: null });
    expect(organic).toMatchObject({ sponsored: false, rank: 1 });
  });

  it("keeps the first of repeated listings and skips unreadable rows", () => {
    const listings = parseMapsListings([
      item({ title: "Acme Cafe", cid: "123" }),
      item({ title: "Acme Cafe (again)", cid: "123" }),
      { type: "maps_search" },
      { type: "local_pack", title: "Other", cid: "5" },
      item({ title: "Other Cafe", cid: "5", place_id: "p5" }),
    ]);

    expect(listings.map((row) => row.title)).toEqual([
      "Acme Cafe",
      "Other Cafe",
    ]);
    expect(listings[1].rank).toBe(2);
  });

  it("normalises a numeric cid and a website with scheme and www", () => {
    const [row] = parseMapsListings([
      item({ cid: 7_551_234, domain: "https://WWW.Acme.Example/menu" }),
    ]);

    expect(row.cid).toBe("7551234");
    expect(row.domain).toBe("acme.example");
  });
});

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
