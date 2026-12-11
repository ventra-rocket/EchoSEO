import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/runtime-env", () => ({
  getRequiredEnvValue: vi.fn(async () => "test-api-key"),
}));

import { fetchQuestionsAnswers } from "@/server/lib/dataforseo/business";
import { fetchLlmResponse } from "@/server/lib/dataforseo/ai";
import { fetchLighthouseResult } from "@/server/lib/dataforseo/lighthouse";
import { AppError } from "@/server/lib/errors";

/** Issues one call through the shared authenticated fetch and returns the AppError it throws. */
async function captureFailure(
  status: number,
  body: unknown,
): Promise<AppError> {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  try {
    await fetchQuestionsAnswers({
      keyword: "test",
      locationCoordinate: "10.7769,106.7009",
      languageCode: "en",
      depth: 10,
    });
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error(`Expected HTTP ${status} to throw`);
}

describe("DataForSEO HTTP failures", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // The exact body a verified-email-but-unverified-account returns, captured
  // from production on 2026-08-12. Its status_code is the whole diagnosis, and
  // it used to be dropped before anything logged it.
  it("carries DataForSEO's own status_code and message in the error message", async () => {
    const error = await captureFailure(403, {
      version: "0.1.20260806",
      status_code: 40104,
      status_message:
        "Please verify your account before using the API. You can complete verification in the user panel: https://app.dataforseo.com/ .",
      cost: 0,
      tasks: null,
    });

    expect(error.message).toContain("40104");
    expect(error.message).toContain("Please verify your account");
  });

  it("treats 403 as an actionable DataForSEO auth failure, not an internal error", async () => {
    const error = await captureFailure(403, {
      status_code: 40104,
      status_message: "Please verify your account before using the API.",
    });

    expect(error.code).toBe("DATAFORSEO_AUTH_FAILED");
  });

  it("still treats a rejected credential (401) as an auth failure", async () => {
    const error = await captureFailure(401, {
      status_code: 40100,
      status_message: "You are not authorized to access this resource.",
    });

    expect(error.code).toBe("DATAFORSEO_AUTH_FAILED");
    expect(error.message).toContain("40100");
  });

  it("keeps the raw body available alongside the summarised message", async () => {
    const error = await captureFailure(403, {
      status_code: 40104,
      status_message: "Please verify your account before using the API.",
    });

    expect(error.details?.responseBody).toContain("40104");
  });

  it("degrades to the plain message when the body is not DataForSEO's envelope", async () => {
    const error = await captureFailure(403, "<html>gateway said no</html>");

    expect(error.message).not.toContain("(");
    expect(error.message).toContain("DataForSEO HTTP 403");
  });

  it("truncates an overlong upstream message so it cannot dominate the log line", async () => {
    const error = await captureFailure(403, {
      status_code: 40104,
      status_message: "x".repeat(500),
    });

    expect(error.message).toContain("...");
    expect(error.message.length).toBeLessThan(400);
  });
});

describe("DataForSEO request deadline", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  async function callThrough(fetchMock: typeof fetch) {
    vi.stubGlobal("fetch", fetchMock);
    return fetchQuestionsAnswers({
      keyword: "test",
      locationCoordinate: "10.7769,106.7009",
      languageCode: "en",
      depth: 10,
    });
  }

  // Unclassified, the abort reached users as "an unexpected error occurred";
  // replaying it would re-buy a call DataForSEO may already have billed.
  it.each(["TimeoutError", "AbortError"])(
    "maps a %s abort to UPSTREAM_UNAVAILABLE without retrying",
    async (name) => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockRejectedValue(new DOMException("aborted", name));

      await expect(callThrough(fetchMock)).rejects.toMatchObject({
        code: "UPSTREAM_UNAVAILABLE",
        name: "DataForSEOTimeoutError",
      });
      expect(fetchMock).toHaveBeenCalledOnce();
    },
  );

  // Headers can arrive in time and the deadline still fire while the body
  // streams in; the wrapper buffers the body inside the deadline.
  it("maps a timeout while reading the body to UPSTREAM_UNAVAILABLE", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new DOMException("aborted", "TimeoutError"));
      },
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(body, { status: 200 }));

    await expect(callThrough(fetchMock)).rejects.toMatchObject({
      code: "UPSTREAM_UNAVAILABLE",
      name: "DataForSEOTimeoutError",
    });
  });

  it("still hands a successful body to the section fetcher", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        status_code: 20000,
        tasks: [
          {
            status_code: 20000,
            path: ["v3", "business_data", "google", "questions_and_answers"],
            cost: 0.01,
            result: [{ items: [] }],
          },
        ],
      }),
    );

    await expect(callThrough(fetchMock)).resolves.toMatchObject({
      billing: { costUsd: 0.01 },
    });
  });
});

describe("DataForSEO billed non-idempotent calls", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // A 5xx does not prove DataForSEO skipped the charge; replaying Lighthouse
  // could bill the user twice for one audit.
  it("does not replay a Lighthouse call on 5xx", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchLighthouseResult({ url: "https://example.com", strategy: "mobile" }),
    ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  // Prompt Explorer and prompt tracking pay per live LLM answer.
  it("does not replay an LLM Responses call on 5xx", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchLlmResponse({
        userPrompt: "best crm",
        modelSlug: "chat_gpt",
        modelName: "gpt-5",
      }),
    ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
