/**
 * Which source the Deep check's Core Web Vitals come from. Runs the real PSI
 * and Chrome UX Report clients over a stubbed `fetch`; only the crawl, storage
 * and email boundaries are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PsiResult } from "@/server/lib/psi/pagespeed";

const { buildDeepReportMock, markReportFailedMock } = vi.hoisted(() => ({
  buildDeepReportMock:
    vi.fn<(input: { psi: PsiResult; desktopPsi: PsiResult | null }) => void>(),
  markReportFailedMock: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({
  WorkflowEntrypoint: class {
    isBase = true;
  },
}));
vi.mock("cloudflare:workflows", () => ({
  NonRetryableError: class extends Error {},
}));
vi.mock("@/server/lib/runtime-env", () => ({
  getRequiredEnvValue: () => Promise.resolve("google-key"),
}));
vi.mock("@/server/services/seo-check/crawl", () => ({
  crawlSite: () => Promise.resolve({ pages: [] }),
}));
vi.mock("@/server/services/seo-check/geo-signals", () => ({
  extractGeoSignals: vi.fn(),
}));
vi.mock("@/server/services/seo-check/deep", () => ({
  buildDeepReport: buildDeepReportMock,
}));
vi.mock("@/server/services/seo-check/report-store", () => ({
  putDeepReport: () => Promise.resolve("r1.json"),
}));
vi.mock("@/server/services/seo-check/report-ready-email", () => ({
  sendReportReadyEmail: vi.fn(),
}));
vi.mock("@/server/services/seo-check/metrics", () => ({
  recordCheckMetric: vi.fn(),
}));
vi.mock("@/server/services/seo-check/seo-reports-repository", () => ({
  markReportRunning: vi.fn(),
  markReportDone: vi.fn(),
  markReportFailed: markReportFailedMock,
}));

const { runDeepSeoCheck } = await import("./deep-seo-check-workflow");

const CRUX_VITALS = { lcpMs: 1100, cls: 0.01, inpMs: 110, ttfbMs: 310 };
const PSI_FIELD_VITALS = { lcpMs: 2200, cls: 0.02, inpMs: 220, ttfbMs: 620 };
const LAB_VITALS = { lcpMs: 3300, cls: 0.03, inpMs: 330, ttfbMs: 930 };

const cruxFound = () =>
  Response.json({
    record: {
      metrics: {
        largest_contentful_paint: { percentiles: { p75: 1100 } },
        cumulative_layout_shift: { percentiles: { p75: "0.01" } },
        interaction_to_next_paint: { percentiles: { p75: 110 } },
        experimental_time_to_first_byte: { percentiles: { p75: 310 } },
      },
    },
  });
const cruxStatus = (status: number) => () =>
  Response.json({ error: { code: status } }, { status });

const LAB_PAYLOAD = {
  lighthouseResult: {
    categories: { performance: { score: 0.9 } },
    audits: {
      "largest-contentful-paint": { numericValue: 3300 },
      "cumulative-layout-shift": { numericValue: 0.03 },
      "total-blocking-time": { numericValue: 330 },
      "server-response-time": { numericValue: 930 },
    },
  },
};
const FIELD_AND_LAB_PAYLOAD = {
  ...LAB_PAYLOAD,
  loadingExperience: {
    metrics: {
      LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2200 },
      CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 2 },
      INTERACTION_TO_NEXT_PAINT: { percentile: 220 },
      EXPERIMENTAL_TIME_TO_FIRST_BYTE: { percentile: 620 },
    },
  },
};

/** Runs one check and returns what the report was built from. */
async function runWith(cruxResponse: () => Response, psiPayload: unknown) {
  let cruxCalls = 0;
  vi.stubGlobal("fetch", async (input: URL) => {
    if (input.hostname === "chromeuxreport.googleapis.com") {
      cruxCalls += 1;
      return cruxResponse();
    }
    return Response.json(psiPayload);
  });
  await runDeepSeoCheck(
    { do: async (_name, callback) => callback() },
    { reportId: "r1", url: "https://x.test/" },
  );
  const { psi, desktopPsi } = buildDeepReportMock.mock.calls[0][0];
  return { psi, desktopPsi, cruxCalls };
}

describe("Deep check Core Web Vitals source", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses Chrome UX Report data over PSI field data, for mobile only", async () => {
    const { psi, desktopPsi, cruxCalls } = await runWith(
      cruxFound,
      FIELD_AND_LAB_PAYLOAD,
    );

    expect(psi).toMatchObject({
      coreWebVitals: CRUX_VITALS,
      cwvSource: "field",
      scores: { performance: 90 },
    });
    // The lookup covers phones, so its numbers must not appear as desktop's.
    expect(desktopPsi?.coreWebVitals).toEqual(PSI_FIELD_VITALS);
    expect(cruxCalls).toBe(1);
  });

  it.each([
    ["PSI field data", FIELD_AND_LAB_PAYLOAD, PSI_FIELD_VITALS, "field"],
    ["the lab run", LAB_PAYLOAD, LAB_VITALS, "lab"],
  ])(
    "falls back to %s when Chrome has no data for the page",
    async (_label, payload, vitals, source) => {
      const { psi } = await runWith(cruxStatus(404), payload);

      expect(psi).toMatchObject({ coreWebVitals: vitals, cwvSource: source });
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["403", cruxStatus(403)],
    ["429", cruxStatus(429)],
    ["503", cruxStatus(503)],
    [
      "a timeout",
      () => {
        throw new DOMException("timed out", "TimeoutError");
      },
    ],
  ])("finishes the check and logs once on %s", async (_label, response) => {
    const { psi, cruxCalls } = await runWith(response, LAB_PAYLOAD);

    expect(psi).toMatchObject({ coreWebVitals: LAB_VITALS, cwvSource: "lab" });
    expect(cruxCalls).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(markReportFailedMock).not.toHaveBeenCalled();
  });
});
