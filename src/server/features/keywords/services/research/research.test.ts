import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchRows: vi.fn(),
  fetchAdsRows: vi.fn(),
}));

vi.mock("@/server/lib/r2-cache", () => ({
  CACHE_TTL: { researchResult: 60 },
  buildCacheKey: vi.fn(async () => "cache-key"),
  getCached: vi.fn(async () => null),
  setCached: vi.fn(async () => undefined),
}));
vi.mock(
  "@/server/features/keywords/repositories/KeywordResearchRepository",
  () => ({
    KeywordResearchRepository: {
      upsertKeywordMetric: vi.fn(async () => undefined),
    },
  }),
);
vi.mock("./research-data", () => ({
  fetchResearchRowsBySource: mocks.fetchRows,
  fetchGoogleAdsResearchRows: mocks.fetchAdsRows,
}));

import { research } from "./research";

const customer = {
  organizationId: "org_1",
  userId: "user_1",
  userEmail: "owner@example.com",
};
const baseInput = {
  projectId: "project_1",
  keywords: ["seo"],
  locationCode: 2840,
  languageCode: "en",
  resultLimit: 150 as const,
  mode: "auto" as const,
  clickstream: false,
};

beforeEach(() => {
  mocks.fetchRows.mockReset().mockResolvedValue([]);
  mocks.fetchAdsRows.mockReset().mockResolvedValue([]);
});

it("researches a wildcard seed as one suggestions call filtered on word boundaries", async () => {
  await research({ ...baseInput, keywords: ["Best * for dogs"] }, customer);

  expect(mocks.fetchRows).toHaveBeenCalledTimes(1);
  expect(mocks.fetchRows.mock.calls[0]?.[0]).toMatchObject({
    source: "suggestions",
    seedKeyword: "for dogs",
    filters: [
      ["keyword", "like", "best % for dogs"],
      "or",
      ["keyword", "like", "best % for dogs %"],
      "or",
      ["keyword", "like", "% best % for dogs"],
      "or",
      ["keyword", "like", "% best % for dogs %"],
    ],
  });
});

it("escapes LIKE metacharacters typed around the wildcard", async () => {
  await research({ ...baseInput, keywords: ["100% * deal"] }, customer);

  const params: unknown = mocks.fetchRows.mock.calls[0]?.[0];
  const filters =
    params && typeof params === "object" && "filters" in params
      ? params.filters
      : undefined;
  expect(filters).toContainEqual(["keyword", "like", "100\\% % deal"]);
});

it("rejects a wildcard seed in a Google Ads country before any paid call", async () => {
  await expect(
    research(
      {
        ...baseInput,
        keywords: ["best * for dogs"],
        locationCode: 2352, // Iceland is served from Google Ads data.
        languageCode: "is",
      },
      customer,
    ),
  ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  expect(mocks.fetchAdsRows).not.toHaveBeenCalled();
  expect(mocks.fetchRows).not.toHaveBeenCalled();
});

it("rejects a seed that is only wildcards", async () => {
  await expect(
    research({ ...baseInput, keywords: ["* *"] }, customer),
  ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  expect(mocks.fetchRows).not.toHaveBeenCalled();
});
