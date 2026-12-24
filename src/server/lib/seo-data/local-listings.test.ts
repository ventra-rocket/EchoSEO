import { describe, expect, it } from "vitest";
import { parseMapsListings } from "./local-listings";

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
