import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const putTextToR2 = vi.hoisted(() => vi.fn());
vi.mock("@/server/lib/r2", () => ({ putTextToR2 }));
// The real reader falls back to a dynamic import, which fake timers cannot flush.
vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: async (name: string) => process.env[name] || undefined,
}));

import { fetchAndStoreLighthouseResult } from "@/server/lib/audit/lighthouse";

const input = {
  url: "https://example.com/",
  pageId: "page-1",
  strategy: "mobile" as const,
  projectId: "project-1",
  auditId: "audit-1",
};

const report = () =>
  Response.json({
    lighthouseResult: {
      categories: { performance: { score: 0.9 }, seo: { score: 1 } },
      audits: { "largest-contentful-paint": { numericValue: 1200 } },
    },
  });

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GOOGLE_PSI_API_KEY", "checker-key");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  putTextToR2.mockResolvedValue({ key: "stored.json", sizeBytes: 10 });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  putTextToR2.mockReset();
});

async function run() {
  const pending = fetchAndStoreLighthouseResult(input);
  await vi.runAllTimersAsync();
  return pending;
}

function requestedUrl(call: number): URL {
  const target = fetchMock.mock.calls[call]?.[0];
  if (!(target instanceof URL)) throw new Error("expected a URL request");
  return target;
}

describe("fetchAndStoreLighthouseResult", () => {
  it("retries a busy PageSpeed response and stores the report", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockResolvedValueOnce(report());

    expect(await run()).toMatchObject({
      performanceScore: 90,
      seoScore: 100,
      lcpMs: 1200,
      r2Key: "stored.json",
    });
    expect(requestedUrl(0).searchParams.get("key")).toBe("checker-key");
  });

  it("does not spend more quota on a URL PageSpeed refuses", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 400 }));

    expect(await run()).toMatchObject({
      performanceScore: null,
      errorMessage: "PSI request failed: 400",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("prefers the audit key over the public checker's key", async () => {
    vi.stubEnv("GOOGLE_PSI_AUDIT_API_KEY", "audit-key");
    fetchMock.mockResolvedValue(report());

    await run();
    expect(requestedUrl(0).searchParams.get("key")).toBe("audit-key");
  });

  it("keeps scores when writing the report to R2 fails", async () => {
    fetchMock.mockResolvedValue(report());
    putTextToR2.mockRejectedValue(new Error("service unavailable"));

    const result = await run();
    expect(result).toMatchObject({ performanceScore: 90, lcpMs: 1200 });
    expect(result.r2Key).toBeUndefined();
  });
});
