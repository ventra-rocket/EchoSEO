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
const keywordRow = (keyword: string) => ({
  keyword,
  searchVolume: 100,
  trend: [],
  cpc: 1,
  competition: 0.5,
  keywordDifficulty: 10,
  intent: "unknown" as const,
});

it("blends suggestions and ideas fairly before falling back to related terms", async () => {
  const row = keywordRow;
  const suggestions = [
    row("seo"),
    row("suggestion one"),
    row("suggestion two"),
  ];
  const ideas = [
    row("seo"),
    row("idea one"),
    row("idea two"),
    row("idea three"),
  ];
  mocks.fetchRows.mockImplementation(async (params: { source: string }) =>
    params.source === "suggestions"
      ? suggestions
      : params.source === "ideas"
        ? ideas
        : [],
  );

  const result = await research(baseInput, customer);

  expect(result.rows.map((item) => item.keyword)).toEqual([
    "seo",
    "suggestion one",
    "idea one",
    "suggestion two",
    "idea two",
    "idea three",
  ]);
  expect(result.source).toBe("blended");
  expect(result.usedFallback).toBe(false);
  expect(mocks.fetchRows).toHaveBeenCalledTimes(2);
  expect(mocks.fetchRows).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({ source: "suggestions", resultLimit: 75 }),
    expect.anything(),
  );
  expect(mocks.fetchRows).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ source: "ideas", resultLimit: 75 }),
    expect.anything(),
  );
});

it("reports related as the source when the thin blend falls back to it", async () => {
  mocks.fetchRows.mockImplementation(async (params: { source: string }) =>
    params.source === "related"
      ? [keywordRow("related one"), keywordRow("related two")]
      : [keywordRow("seo")],
  );

  const result = await research(baseInput, customer);

  expect(result.source).toBe("related");
  expect(result.usedFallback).toBe(true);
  expect(mocks.fetchRows).toHaveBeenCalledTimes(3);
});

it.each(["ideas", "suggestions"])(
  "keeps the paid %s rows when the other source times out",
  async (source) => {
    const timeout = new Error("Timed out");
    timeout.name = "DataForSEOTimeoutError";
    mocks.fetchRows.mockImplementation(async (params: { source: string }) => {
      if (params.source !== source) throw timeout;
      return [keywordRow("seo tools")];
    });

    await expect(research(baseInput, customer)).resolves.toMatchObject({
      rows: [keywordRow("seo tools")],
      source,
      partial: true,
    });
    expect(mocks.fetchRows).toHaveBeenCalledTimes(2);

    // A surviving source with nothing to show is still a failed search.
    mocks.fetchRows.mockImplementation(async (params: { source: string }) => {
      if (params.source !== source) throw timeout;
      return [];
    });
    await expect(research(baseInput, customer)).rejects.toThrow("Timed out");
  },
);

it("waits for the sibling paid source call before returning a failed blend", async () => {
  mocks.fetchRows.mockImplementation(async (params: { source: string }) => {
    if (params.source === "suggestions") throw new Error("suggestions failed");
    return [keywordRow("seo tools")];
  });

  await expect(research(baseInput, customer)).rejects.toThrow(
    "suggestions failed",
  );
  expect(mocks.fetchRows).toHaveBeenCalledTimes(2);
});
