import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/runtime-env", () => ({
  getRequiredEnvValue: vi.fn(async () => "test-api-key"),
}));

import {
  buildRankCheckResult,
  fetchLiveSerp,
  fetchRankCheckTaskResult,
  postRankCheckTasks,
} from "@/server/lib/dataforseo/serp";

function parseDataforseoRequestBody(init: RequestInit | undefined): unknown {
  const body = init?.body;
  if (typeof body !== "string") {
    throw new Error("Expected DataForSEO request body to be a string");
  }
  return JSON.parse(body) as unknown;
}

function liveSerpResponse(task: Record<string, unknown>) {
  return Response.json({
    status_code: 20000,
    tasks: [
      {
        path: ["v3", "serp", "google", "organic", "live", "advanced"],
        cost: 0.002,
        ...task,
      },
    ],
  });
}

function organic(domain: string | null) {
  return { type: "organic", domain };
}

describe("live SERP", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const query = {
    keyword: "obscure query",
    locationCode: 2840,
    languageCode: "en",
  };

  // A charged "No Search Results." task is a valid empty SERP, not a failure.
  it("returns an empty, still-billed result for DataForSEO's no-results task", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        liveSerpResponse({
          status_code: 40102,
          status_message: "No Search Results.",
          result_count: 0,
          result: [],
        }),
      ),
    );

    await expect(fetchLiveSerp(query)).resolves.toMatchObject({
      data: [],
      billing: { costUsd: 0.002 },
    });
  });

  // Depth is billed per 10 results and crawled sequentially against the 60s
  // deadline; a deeper crawl must be an explicit request.
  it("crawls the top 20 by default and an explicit depth on request", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () =>
        liveSerpResponse({ status_code: 20000, result: [{ items: [] }] }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await fetchLiveSerp(query);
    await fetchLiveSerp({ ...query, depth: 100 });

    expect(parseDataforseoRequestBody(fetchMock.mock.calls[0]?.[1])).toEqual([
      expect.objectContaining({ depth: 20 }),
    ]);
    expect(parseDataforseoRequestBody(fetchMock.mock.calls[1]?.[1])).toEqual([
      expect.objectContaining({ depth: 100 }),
    ]);
  });

  it("credits results wrapped in google.com/goto to the site in their breadcrumb", async () => {
    const goto = {
      domain: "google.com",
      url: "https://google.com/goto?url=CAES",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        liveSerpResponse({
          status_code: 20000,
          result: [
            {
              items: [
                {
                  type: "organic",
                  rank_group: 1,
                  ...goto,
                  breadcrumb: "230+ comments · 2 years ago",
                },
                {
                  type: "organic",
                  rank_group: 2,
                  ...goto,
                  breadcrumb: "https://www.example.com › blog",
                },
                {
                  type: "organic",
                  rank_group: 3,
                  domain: "plain.com",
                  url: "https://plain.com/a",
                },
              ],
            },
          ],
        }),
      ),
    );

    const { data } = await fetchLiveSerp(query);

    expect(data.map((item) => item.domain)).toEqual([
      null,
      "example.com",
      "plain.com",
    ]);
  });
});

describe("rank check task queue", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("posts queued tasks, maps ids by tag, and sums cost over all entries", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        status_code: 20000,
        tasks: [
          {
            id: "task-a",
            status_code: 20100,
            cost: 0.0006,
            data: { tag: "kw-1:desktop" },
          },
          {
            id: "task-b",
            status_code: 20100,
            cost: 0.0006,
            data: { tag: "kw-1:mobile" },
          },
          {
            id: "task-c",
            status_code: 40006,
            status_message: "Task Limit Exceeded",
            cost: 0.0006,
            data: { tag: "kw-2:desktop" },
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await postRankCheckTasks({
      tasks: [
        { keyword: "alpha", keywordId: "kw-1", device: "desktop" },
        { keyword: "alpha", keywordId: "kw-1", device: "mobile" },
        { keyword: "beta", keywordId: "kw-2", device: "desktop" },
      ],
      locationCode: 2840,
      languageCode: "en",
      depth: 20,
      targetDomain: "example.com",
    });

    expect(
      fetchMock.mock.calls.map(([url]) =>
        typeof url === "string" || url instanceof URL
          ? url.toString()
          : url.url,
      ),
    ).toEqual(["https://api.dataforseo.com/v3/serp/google/organic/task_post"]);

    // Every posted task asks DataForSEO to stop crawling at the target's
    // organic listing — that is what cuts the actual crawl cost for ranking
    // domains without false "not ranking" stops on sitelinks/PAA mentions.
    const stopCrawl = {
      stop_crawl_on_match: [
        { match_value: "example.com", match_type: "with_subdomains" },
      ],
      find_targets_in: ["organic"],
    };
    expect(
      parseDataforseoRequestBody(fetchMock.mock.calls[0]?.[1]),
    ).toMatchObject([stopCrawl, stopCrawl, stopCrawl]);
    expect(result.data).toEqual([
      {
        keyword: "alpha",
        keywordId: "kw-1",
        device: "desktop",
        taskId: "task-a",
      },
      {
        keyword: "alpha",
        keywordId: "kw-1",
        device: "mobile",
        taskId: "task-b",
      },
    ]);
    // The rejected entry's cost is still metered: a charge is a charge.
    expect(result.billing.costUsd).toBeCloseTo(0.0018, 10);
    expect(result.billing.path).toEqual([
      "v3",
      "serp",
      "google",
      "organic",
      "task_post",
    ]);
  });

  it("reports a queued task still in progress as pending", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        status_code: 20000,
        tasks: [{ id: "task-a", status_code: 40602 }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await fetchRankCheckTaskResult({
      taskId: "task-a",
      keywordId: "kw-1",
      keyword: "alpha",
      targetDomain: "example.com",
    });

    expect(outcome).toEqual({ status: "pending" });
  });

  it("parses a completed queued task into a rank check result", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        status_code: 20000,
        tasks: [
          {
            id: "task-a",
            status_code: 20000,
            cost: 0,
            path: ["v3", "serp", "google", "organic", "task_get", "advanced"],
            result: [
              {
                items: [
                  {
                    type: "organic",
                    rank_group: 3,
                    rank_absolute: 4,
                    domain: "www.example.com",
                    url: "https://www.example.com/page",
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await fetchRankCheckTaskResult({
      taskId: "task-a",
      keywordId: "kw-1",
      keyword: "alpha",
      targetDomain: "example.com",
    });

    expect(outcome).toEqual({
      status: "completed",
      result: {
        keywordId: "kw-1",
        keyword: "alpha",
        // rank_group (3), not rank_absolute (4) — the extra absolute slot is a
        // SERP feature, not an organic competitor above us.
        position: 3,
        url: "https://www.example.com/page",
        serpFeatures: ["organic"],
        topDomains: ["example.com"],
      },
    });
  });

  it("lists the registrable domains of the first ten organic results once each", () => {
    const { topDomains } = buildRankCheckResult(
      { keywordId: "kw-1", keyword: "alpha", targetDomain: "example.com" },
      [
        { type: "paid", domain: "ads.example.net" },
        organic("www.first.com.vn"),
        organic("blog.first.com.vn"),
        // A Google redirect whose real site is unknown.
        organic(null),
        ...["b", "c", "d", "e", "f", "g", "h"].map((name) =>
          organic(`${name}.com`),
        ),
        organic("eleventh.com"),
      ],
    );
    expect(topDomains).toEqual([
      "first.com.vn",
      "b.com",
      "c.com",
      "d.com",
      "e.com",
      "f.com",
      "g.com",
      "h.com",
    ]);
  });

  // The reported position is the number the user sees when they count organic
  // results on the page. DataForSEO's rank_absolute counts SERP features (AI
  // overview, local pack, People Also Ask) as positions too, so reading it as
  // "rank" silently reports a #1 organic result as #4.
  it("reports the organic rank, not the absolute SERP slot", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        status_code: 20000,
        tasks: [
          {
            id: "task-a",
            status_code: 20000,
            cost: 0,
            path: ["v3", "serp", "google", "organic", "task_get", "advanced"],
            result: [
              {
                items: [
                  { type: "ai_overview", rank_group: 1, rank_absolute: 1 },
                  { type: "local_pack", rank_group: 1, rank_absolute: 2 },
                  { type: "people_also_ask", rank_group: 1, rank_absolute: 3 },
                  {
                    type: "organic",
                    rank_group: 1,
                    rank_absolute: 4,
                    domain: "example.com",
                    url: "https://example.com/page",
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await fetchRankCheckTaskResult({
      taskId: "task-a",
      keywordId: "kw-1",
      keyword: "alpha",
      targetDomain: "example.com",
    });

    expect(outcome).toMatchObject({
      status: "completed",
      result: { position: 1 },
    });
  });

  // Some SERP element types carry only rank_absolute. Falling back keeps a
  // position rather than reporting "not ranking" for a page that does rank.
  it("falls back to rank_absolute when rank_group is absent", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        status_code: 20000,
        tasks: [
          {
            id: "task-a",
            status_code: 20000,
            cost: 0,
            path: ["v3", "serp", "google", "organic", "task_get", "advanced"],
            result: [
              {
                items: [
                  {
                    type: "organic",
                    rank_absolute: 7,
                    domain: "example.com",
                    url: "https://example.com/page",
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await fetchRankCheckTaskResult({
      taskId: "task-a",
      keywordId: "kw-1",
      keyword: "alpha",
      targetDomain: "example.com",
    });

    expect(outcome).toMatchObject({
      status: "completed",
      result: { position: 7 },
    });
  });
});
