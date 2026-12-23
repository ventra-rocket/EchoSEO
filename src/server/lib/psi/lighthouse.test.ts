import { describe, expect, it } from "vitest";
import { readStoredLighthousePayload } from "@/server/lib/lighthousePayload";
import { parsePsiLighthousePayload } from "@/server/lib/psi/lighthouse";

const input = { url: "https://example.com/", strategy: "mobile" as const };

function psiReport(overrides: Record<string, unknown> = {}) {
  return {
    lighthouseResult: {
      requestedUrl: "https://example.com/",
      finalUrl: "https://www.example.com/",
      lighthouseVersion: "13.0.1",
      categories: {
        performance: {
          score: 0.54,
          auditRefs: [
            { id: "unused-javascript" },
            { id: "document-latency-insight" },
          ],
        },
        accessibility: { score: 0.93, auditRefs: [] },
        "best-practices": { score: 0.79, auditRefs: [] },
        seo: { score: 0.92, auditRefs: [] },
      },
      audits: {
        "unused-javascript": {
          title: "Reduce unused JavaScript",
          description: "Trim dead code.",
          score: 0,
          scoreDisplayMode: "metricSavings",
          details: {
            overallSavingsMs: 1270,
            overallSavingsBytes: 193002,
            items: [{ url: "https://cdn.example.com/app.js" }],
          },
        },
        // Insight audits report one object instead of a list.
        "document-latency-insight": {
          title: "Document request latency",
          score: 0,
          scoreDisplayMode: "metricSavings",
          details: { items: { latencyMs: 120 } },
        },
        "largest-contentful-paint": {
          score: 0.2,
          displayValue: "5.1 s",
          numericValue: 5100,
        },
      },
      ...overrides,
    },
  };
}

describe("parsePsiLighthousePayload", () => {
  it("keeps scores, metrics and issues in a payload the reader accepts", () => {
    const payload = parsePsiLighthousePayload(psiReport(), input);

    expect(payload.source).toBe("pagespeed-insights");
    expect(payload.metadata.finalUrl).toBe("https://www.example.com/");
    expect(payload.scores).toEqual({
      performance: 54,
      accessibility: 93,
      "best-practices": 79,
      seo: 92,
    });
    expect(payload.metrics.largestContentfulPaint.numericValue).toBe(5100);

    const { report } = readStoredLighthousePayload(JSON.stringify(payload));
    expect(report.issues.map((issue) => issue.auditKey)).toEqual([
      "unused-javascript",
      "document-latency-insight",
    ]);
  });

  it("reports why Lighthouse could not load the page", () => {
    const noScores = {
      categories: { performance: { score: null } },
      audits: {},
    };
    expect(() =>
      parsePsiLighthousePayload(
        psiReport({
          ...noScores,
          runtimeError: { code: "NO_FCP", message: "The page did not paint." },
        }),
        input,
      ),
    ).toThrow("The page did not paint.");
    expect(() => parsePsiLighthousePayload(psiReport(noScores), input)).toThrow(
      "Lighthouse returned no category scores",
    );
  });

  it("rejects a response without a report", () => {
    expect(() => parsePsiLighthousePayload({}, input)).toThrow(
      "lighthouseResult",
    );
  });

  it("still reads reports stored before the switch to PageSpeed Insights", () => {
    const old = {
      ...parsePsiLighthousePayload(psiReport(), input),
      source: "dataforseo-lighthouse",
    };
    expect(
      readStoredLighthousePayload(JSON.stringify(old)).storedPayload,
    ).not.toBeNull();
  });
});
