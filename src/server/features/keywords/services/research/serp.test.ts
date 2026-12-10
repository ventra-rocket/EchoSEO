import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCached: vi.fn(),
  setCached: vi.fn(),
  live: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({
  waitUntil: (promise: Promise<unknown>) => void promise,
}));
vi.mock("@/server/lib/r2-cache", () => ({
  buildCacheKey: vi.fn(async () => "serp-key"),
  getCached: mocks.getCached,
  setCached: mocks.setCached,
}));
vi.mock("@/server/lib/seo-data", () => ({
  createSeoDataProvider: () => ({ serp: { live: mocks.live } }),
}));

import { getSerpAnalysis } from "./serp";

const customer = {
  organizationId: "org_1",
  userId: "user_1",
  userEmail: "owner@example.com",
};
const input = {
  projectId: "project_1",
  keyword: "seo tools",
  locationCode: 2840,
  languageCode: "en",
};
const shallowSnapshot = {
  requestedKeyword: "seo tools",
  depth: 20,
  items: [
    {
      rank: 1,
      title: "Best SEO tools",
      url: "https://example.com/",
      domain: "example.com",
      description: "",
      etv: null,
      estimatedPaidTrafficCost: null,
      referringDomains: null,
      backlinks: null,
      isNew: false,
      rankChange: null,
    },
  ],
};

beforeEach(() => {
  mocks.getCached.mockReset();
  mocks.setCached.mockReset().mockResolvedValue(undefined);
  mocks.live.mockReset();
});

it("answers a shallower request from a deeper cached snapshot without a paid crawl", async () => {
  mocks.getCached.mockResolvedValue({ ...shallowSnapshot, depth: 100 });

  const result = await getSerpAnalysis({ ...input, depth: 20 }, customer);

  expect(result.depth).toBe(100);
  expect(mocks.live).not.toHaveBeenCalled();
});

// DataForSEO reports "no results" transiently. An empty top-100 crawl must not
// wipe the top 20 on screen (or hide "Load top 100" as a retry), nor overwrite
// the cached snapshot.
it("keeps the cached shallow snapshot when the deeper crawl comes back empty", async () => {
  mocks.getCached.mockResolvedValue(shallowSnapshot);
  mocks.live.mockResolvedValue([]);

  const result = await getSerpAnalysis({ ...input, depth: 100 }, customer);

  expect(result).toEqual(shallowSnapshot);
  expect(mocks.setCached).not.toHaveBeenCalled();
});
