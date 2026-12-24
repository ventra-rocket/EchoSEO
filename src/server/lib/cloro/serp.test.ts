import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/runtime-env", () => ({
  getRequiredEnvValue: async () => "cloro-key",
}));

import {
  fetchCloroLiveSerp,
  fetchCloroRankCheck,
  fetchCloroRankCheckTaskResult,
  postCloroRankCheckTasks,
} from "@/server/lib/cloro/serp";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

function sentBody(call = 0): unknown {
  const body = fetchMock.mock.calls[call]?.[1]?.body;
  return typeof body === "string" ? JSON.parse(body) : undefined;
}

const serp = {
  aioverview: { text: "Answer" },
  localResults: [{ title: "A shop", link: "https://target.vn/" }],
  organicResults: [
    {
      position: 2,
      title: "Redirected",
      link: "",
      redirectLink: "https://www.google.com/goto?url=CAES123",
      displayedLink: "https://shop.target.vn › giay",
    },
    { position: 1, title: "First", link: "https://www.other.vn/a" },
  ],
};

const query = {
  keyword: "giày cầu lông",
  locationCode: 2704,
  languageCode: "vi",
};
const rankQuery = {
  ...query,
  keywordId: "kw-1",
  device: "mobile" as const,
  targetDomain: "target.vn",
  depth: 100,
};
const taskQuery = {
  taskId: "task/1",
  keywordId: "kw-1",
  keyword: "giày cầu lông",
  targetDomain: "target.vn",
};

describe("Cloro live SERP", () => {
  it("asks for the tracker's market and orders organic results by rank", async () => {
    fetchMock.mockResolvedValue(Response.json({ success: true, result: serp }));

    const items = await fetchCloroLiveSerp(query);

    expect(sentBody()).toEqual({
      query: "giày cầu lông",
      country: "vn",
      hl: "vi",
      device: "desktop",
      pages: 2,
    });
    expect(
      items
        .filter((item) => item.type === "organic")
        .map((item) => [item.rank_group, item.domain]),
    ).toEqual([
      [1, "other.vn"],
      [2, "shop.target.vn"],
    ]);
  });

  it("ranks a domain by organic position, never past page three", async () => {
    fetchMock.mockResolvedValue(Response.json({ success: true, result: serp }));

    const result = await fetchCloroRankCheck(rankQuery);

    expect(sentBody()).toMatchObject({ pages: 3, device: "mobile" });
    // The local pack lists the domain first; only organic results count.
    expect(result).toMatchObject({ keywordId: "kw-1", position: 2 });
    expect(result.serpFeatures).toEqual([
      "ai_overview",
      "local_pack",
      "organic",
    ]);
    // Best first, by registrable domain: the redirected result is shop.target.vn.
    expect(result.topDomains).toEqual(["other.vn", "target.vn"]);
  });

  it("fails instead of reporting an unreadable page as not ranking", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ success: true, result: { renamedResults: [] } }),
    );
    await expect(fetchCloroRankCheck(rankQuery)).rejects.toThrow(
      "invalid Google SERP response",
    );
  });
});

describe("Cloro request failures", () => {
  it("waits for a free slot when the plan's concurrency is used up", async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "CONCURRENCY_LIMIT_EXCEEDED" } },
          { status: 429 },
        ),
      )
      .mockResolvedValueOnce(Response.json({ success: true, result: serp }));

    const pending = fetchCloroLiveSerp(query);
    await vi.runAllTimersAsync();
    expect(await pending).not.toHaveLength(0);
  });

  it("does not repeat a live read that may already be charged", async () => {
    fetchMock.mockResolvedValue(new Response("busy", { status: 503 }));
    await expect(fetchCloroLiveSerp(query)).rejects.toMatchObject({
      code: "UPSTREAM_UNAVAILABLE",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("names the refused key without printing it", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { message: "Invalid API key" } }, { status: 401 }),
    );
    const error = await fetchCloroLiveSerp(query).catch(String);
    expect(error).toContain("Cloro HTTP 401: Invalid API key");
    expect(error).not.toContain("cloro-key");
  });
});

describe("Cloro queued rank checks", () => {
  it("maps out-of-order entries to their keywords and leaves out rejected ones", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        success: true,
        results: [
          { success: true, index: 2, task: { id: "t-2" } },
          { success: false, index: 1, error: { code: "VALIDATION_ERROR" } },
          { success: true, index: 0, task: { id: "t-0" } },
        ],
      }),
    );

    const tasks = ["a", "b", "c"].map((keyword) => ({
      keyword,
      keywordId: `id-${keyword}`,
      device: "desktop" as const,
    }));
    const posted = await postCloroRankCheckTasks({
      tasks,
      locationCode: 2704,
      languageCode: "vi",
      depth: 10,
      targetDomain: "target.vn",
    });

    expect(
      posted.map((task) => [task.keyword, task.taskId, task.provider]),
    ).toEqual([
      ["c", "t-2", "cloro"],
      ["a", "t-0", "cloro"],
    ]);
  });

  it("reports waiting, finished and failed tasks", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ task: { status: "PROCESSING" } }))
      .mockResolvedValueOnce(
        Response.json({
          task: { status: "COMPLETED" },
          response: { success: true, result: serp },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          task: { status: "FAILED" },
          response: { error: { message: "Task failed after max retries" } },
        }),
      );

    expect(await fetchCloroRankCheckTaskResult(taskQuery)).toEqual({
      status: "pending",
    });
    expect(await fetchCloroRankCheckTaskResult(taskQuery)).toMatchObject({
      status: "completed",
      result: { position: 2 },
    });
    expect(await fetchCloroRankCheckTaskResult(taskQuery)).toEqual({
      status: "failed",
      message: "Task failed after max retries",
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.cloro.dev/v1/async/task/task%2F1",
    );
  });
});
