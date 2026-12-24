import { describe, expect, it } from "vitest";
import type { LocalListing } from "@/server/lib/seo-data/local-listings";
import {
  summarizeLocalPoints,
  topLocalCompetitors,
} from "./localRankAggregation";

const TARGET = { cid: "123", businessName: "Acme Cafe", domain: null };

function listing(
  title: string,
  rank: number | null,
  overrides: Partial<LocalListing> = {},
): LocalListing {
  return {
    rank,
    title,
    cid: title.toLowerCase().replace(/\W/g, ""),
    placeId: null,
    domain: null,
    address: null,
    rating: 4,
    reviews: 10,
    sponsored: false,
    ...overrides,
  };
}

describe("summarizeLocalPoints", () => {
  it("averages only the points where the business was found", () => {
    const summary = summarizeLocalPoints([
      { status: "completed", rank: 1, resultsCount: 20 },
      { status: "completed", rank: 4, resultsCount: 8 },
      { status: "completed", rank: null, resultsCount: 14 },
      { status: "failed", rank: null, resultsCount: null },
      { status: "pending", rank: null, resultsCount: null },
    ]);

    expect(summary).toEqual({
      points: 5,
      completed: 3,
      failed: 1,
      pending: 1,
      found: 2,
      top3: 1,
      averageRank: 2.5,
      // One of three completed points, not one of two found ones.
      top3Percent: 33,
      resultsMin: 8,
      resultsMax: 20,
    });
  });

  it("reports no average and no share when nothing completed", () => {
    expect(
      summarizeLocalPoints([
        { status: "failed", rank: null, resultsCount: null },
        { status: "pending", rank: null, resultsCount: null },
      ]),
    ).toMatchObject({
      averageRank: null,
      top3Percent: null,
      found: 0,
      resultsMin: null,
      resultsMax: null,
    });
  });
});

describe("topLocalCompetitors", () => {
  it("ranks by how many points list them, then by better average rank", () => {
    const competitors = topLocalCompetitors(
      [
        {
          status: "completed",
          listings: [
            listing("Acme Cafe", 1, { cid: "123" }),
            listing("Rival Cafe", 2),
            listing("Third Cafe", 3),
          ],
        },
        {
          status: "completed",
          listings: [listing("Rival Cafe", 1), listing("Third Cafe", 5)],
        },
        {
          status: "completed",
          listings: [listing("Corner Cafe", 1)],
        },
      ],
      TARGET,
    );

    expect(
      competitors.map((c) => [c.title, c.appearances, c.averageRank, c.top3]),
    ).toEqual([
      ["Rival Cafe", 2, 1.5, 2],
      ["Third Cafe", 2, 4, 1],
      ["Corner Cafe", 1, 1, 1],
    ]);
  });

  it("leaves out the tracked business, ads and unfinished points", () => {
    const competitors = topLocalCompetitors(
      [
        {
          status: "completed",
          listings: [
            listing("Acme Cafe", 1, { cid: "123" }),
            listing("Promoted Cafe", null, { sponsored: true }),
            listing("Rival Cafe", 2),
          ],
        },
        { status: "failed", listings: [listing("Ghost Cafe", 1)] },
      ],
      TARGET,
    );

    expect(competitors.map((c) => c.title)).toEqual(["Rival Cafe"]);
  });

  it("keeps a look-alike with another cid as a competitor", () => {
    // The same rule as matching: with a cid, a same-named listing is someone
    // else — so it belongs in the competitor list, not in the business's rank.
    const competitors = topLocalCompetitors(
      [
        {
          status: "completed",
          listings: [listing("Acme Cafe", 1, { cid: "999" })],
        },
      ],
      TARGET,
    );

    expect(competitors).toMatchObject([{ title: "Acme Cafe", appearances: 1 }]);
  });

  it("returns at most the requested number", () => {
    const points = [
      {
        status: "completed" as const,
        listings: Array.from({ length: 12 }, (_, index) =>
          listing(`Cafe ${index}`, index + 1),
        ),
      },
    ];

    expect(topLocalCompetitors(points, TARGET)).toHaveLength(10);
    expect(topLocalCompetitors(points, TARGET, 3)).toHaveLength(3);
  });
});
