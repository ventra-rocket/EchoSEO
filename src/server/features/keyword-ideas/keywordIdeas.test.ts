import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cache: new Map<string, unknown>(),
  getPerformance: vi.fn(),
  allow: vi.fn(async () => true),
  NotConnected: class extends Error {},
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/r2-cache", () => ({
  buildCacheKey: async (_prefix: string, params: unknown) =>
    JSON.stringify(params),
  getCached: async (key: string) => mocks.cache.get(key) ?? null,
  setCached: async (key: string, value: unknown) => {
    mocks.cache.set(key, value);
  },
}));
vi.mock("@/server/lib/keyed-rate-limit", () => ({
  createDurableRateLimiter: () => mocks.allow,
}));
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscNotConnectedError: mocks.NotConnected,
  GscService: { getPerformance: mocks.getPerformance },
}));

import { parseSuggestions } from "@/server/features/keyword-ideas/autocomplete";
import { classifyIdea } from "@/server/features/keyword-ideas/ideaQueries";
import {
  KeywordIdeasService,
  mergeIdeas,
} from "@/server/features/keyword-ideas/KeywordIdeasService";

const fetchMock = vi.fn<typeof fetch>();

function answer(input: Parameters<typeof fetch>[0], keywords: string[]) {
  const query = input instanceof URL ? input.searchParams.get("q") : "";
  return Response.json([query, keywords, [], [], {}]);
}

const input = {
  projectId: "p-1",
  organizationId: "org-1",
  seed: "Giày Cầu Lông",
  locationCode: 2704,
  languageCode: "vi",
  letters: false,
};

beforeEach(() => {
  mocks.cache.clear();
  mocks.allow.mockResolvedValue(true);
  mocks.getPerformance.mockRejectedValue(new mocks.NotConnected());
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  mocks.getPerformance.mockReset();
});

describe("parseSuggestions", () => {
  it("drops suggested websites and rejects an unknown shape", () => {
    expect(
      parseSuggestions([
        "yonex",
        ["yonex.com", "yonex 65z3"],
        [],
        [],
        { "google:suggesttype": ["NAVIGATION", "QUERY"] },
      ]),
    ).toEqual(["yonex 65z3"]);
    expect(() => parseSuggestions({ error: "changed" })).toThrow();
  });
});

describe("classifyIdea", () => {
  it.each([
    ["giày cầu lông hãng nào tốt nhất", "vi", "question"],
    ["cách chọn giày cầu lông", "vi", "question"],
    ["giày cầu lông có chạy bộ được không", "vi", "question"],
    ["yonex so với lining", "vi", "comparison"],
    ["giày cầu lông giá rẻ", "vi", "buying"],
    // "giáo" must not read as "giá".
    ["giày cho giáo viên", "vi", "other"],
    ["how to clean shoes", "en", "question"],
    ["nike vs adidas", "en", "comparison"],
    ["laufschuhe kaufen", "de", "other"],
  ])("reads %s (%s) as %s", (keyword, language, group) => {
    expect(classifyIdea(keyword, language)).toBe(group);
  });
});

describe("mergeIdeas", () => {
  it("adds unaccented searches to the accented keyword, weighting position", () => {
    const ideas = mergeIdeas(
      ["giày yonex", "giày lining"],
      new Map([
        ["giày lining", { clicks: 1, impressions: 10, position: 2 }],
        ["giay lining", { clicks: 2, impressions: 30, position: 6 }],
        ["giày cũ", { clicks: 0, impressions: 5, position: 40 }],
      ]),
      "vi",
    );
    expect(ideas.map((idea) => [idea.keyword, idea.suggested])).toEqual([
      ["giày lining", true],
      ["giày cũ", false],
      ["giày yonex", true],
    ]);
    expect(ideas[0].site).toEqual({ clicks: 3, impressions: 40, position: 5 });
    expect(ideas[2].site).toBeNull();
  });

  it("keeps an unaccented search apart when several keywords fit it", () => {
    const plain = { clicks: 4, impressions: 50, position: 3 };
    const ideas = mergeIdeas(
      ["bàn ghế", "bán ghế"],
      new Map([["ban ghe", plain]]),
      "vi",
    );
    expect(ideas.map((idea) => [idea.keyword, idea.site])).toEqual([
      ["ban ghe", plain],
      ["bàn ghế", null],
      ["bán ghế", null],
    ]);
  });
});

describe("KeywordIdeasService.explore", () => {
  it("asks Google for the chosen market and works without Search Console", async () => {
    fetchMock.mockImplementation(async (url) => answer(url, ["giày yonex"]));

    const result = await KeywordIdeasService.explore(input);

    const first = fetchMock.mock.calls[0]?.[0];
    if (!(first instanceof URL)) throw new Error("expected a URL");
    expect(first.searchParams.get("q")).toBe("giày cầu lông");
    expect(first.searchParams.get("gl")).toBe("vn");
    expect(first.searchParams.get("hl")).toBe("vi");
    expect(result).toMatchObject({
      partial: false,
      siteData: { state: "not_connected" },
      ideas: [{ keyword: "giày yonex" }],
    });
    // A free Cloudflare plan allows 50 outgoing requests per page request.
    expect(fetchMock.mock.calls.length).toBeLessThan(20);
  });

  it("only looks up the letters when A-Z is added to a cached search", async () => {
    fetchMock.mockImplementation(async (url) => answer(url, ["giày yonex"]));
    await KeywordIdeasService.explore(input);
    fetchMock.mockClear();

    await KeywordIdeasService.explore({ ...input, letters: true });
    for (const [url] of fetchMock.mock.calls) {
      if (!(url instanceof URL)) throw new Error("expected a URL");
      expect(url.searchParams.get("q")).toMatch(/^giày cầu lông \p{L}$/u);
    }
  });

  it("stops asking once Google refuses, and does not cache the gap", async () => {
    fetchMock
      .mockImplementationOnce(async (url) => answer(url, ["giày yonex"]))
      .mockResolvedValue(new Response("", { status: 429 }));

    const result = await KeywordIdeasService.explore(input);
    expect(result).toMatchObject({
      partial: true,
      ideas: [{ keyword: "giày yonex" }],
    });
    expect(fetchMock.mock.calls.length).toBeLessThan(10);
    expect(mocks.cache.size).toBe(0);
  });

  it("still lists the site's own queries when Google is blocked", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 429 }));
    mocks.getPerformance.mockResolvedValue({
      siteUrl: "sc-domain:example.vn",
      rows: [
        {
          keys: ["giày cầu lông nữ"],
          clicks: 1,
          impressions: 9,
          ctr: 0.1,
          position: 7,
        },
      ],
    });
    expect((await KeywordIdeasService.explore(input)).ideas).toMatchObject([
      { keyword: "giày cầu lông nữ", suggested: false },
    ]);
  });

  it("fails clearly when no source has anything", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 429 }));
    await expect(KeywordIdeasService.explore(input)).rejects.toMatchObject({
      code: "UPSTREAM_UNAVAILABLE",
    });
  });

  it("refuses new lookups over the hourly limit but serves cached ones", async () => {
    fetchMock.mockImplementation(async (url) => answer(url, ["giày yonex"]));
    await KeywordIdeasService.explore(input);
    mocks.allow.mockResolvedValue(false);

    expect((await KeywordIdeasService.explore(input)).ideas).toHaveLength(1);
    await expect(
      KeywordIdeasService.explore({ ...input, seed: "vợt" }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });
});
