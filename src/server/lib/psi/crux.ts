/**
 * Chrome UX Report API client: real-user Core Web Vitals for one exact page.
 *
 * Google has announced it will stop including this data in PageSpeed Insights
 * responses, without giving a date, and names this API as the replacement:
 * https://developers.google.com/speed/docs/insights/v5/get-started
 * API reference: https://developer.chrome.com/docs/crux/api
 */
import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import type { CoreWebVitalsSignals } from "@/server/lib/seo-rules/rules/core-web-vitals";

const CRUX_ENDPOINT =
  "https://chromeuxreport.googleapis.com/v1/records:queryRecord";

/** A plain lookup with no page load, so a slow answer is not worth waiting for. */
const CRUX_TIMEOUT_MS = 5_000;

// Google documents p75 as "integer | string": CLS arrives as "0.12", the
// others as integers. The pattern keeps "" from being read as a perfect 0.
const p75 = z.union([
  z.number().nonnegative(),
  z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .transform(Number),
]);
const metric = z
  .object({ percentiles: z.object({ p75: p75.nullish() }).nullish() })
  .nullish();

const cruxResponseSchema = z.object({
  record: z.object({
    metrics: z.object({
      largest_contentful_paint: metric,
      cumulative_layout_shift: metric,
      interaction_to_next_paint: metric,
      experimental_time_to_first_byte: metric,
    }),
  }),
});

/**
 * p75 values from phone visits to `url`, or null when Chrome has no data for
 * the page. A page with only some of the four metrics also returns null, the
 * same rule PSI field data follows: the report scores them as one set, and
 * filling gaps from a lab run would mix two sources under one label.
 *
 * Throws on any other failure; the caller decides what that costs.
 */
export async function fetchCruxPageVitals(
  url: string,
  apiKey: string,
): Promise<CoreWebVitalsSignals | null> {
  const endpoint = new URL(CRUX_ENDPOINT);
  endpoint.searchParams.set("key", apiKey);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      // `url`, never `origin`: site-wide numbers are not this page's numbers.
      url,
      formFactor: "PHONE",
      metrics: Object.keys(cruxResponseSchema.shape.record.shape.metrics.shape),
    }),
    signal: AbortSignal.timeout(CRUX_TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const hint =
      response.status === 403
        ? " (is the Chrome UX Report API enabled in the key's Google Cloud project?)"
        : "";
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `Chrome UX Report request failed: ${response.status}${hint}`,
    );
  }

  const parsed = cruxResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      "Chrome UX Report returned an unexpected response",
    );
  }

  const m = parsed.data.record.metrics;
  const lcp = m.largest_contentful_paint?.percentiles?.p75;
  const cls = m.cumulative_layout_shift?.percentiles?.p75;
  const inp = m.interaction_to_next_paint?.percentiles?.p75;
  const ttfb = m.experimental_time_to_first_byte?.percentiles?.p75;
  if (lcp == null || cls == null || inp == null || ttfb == null) {
    return null;
  }
  // Unlike PSI, CLS is already the real value here, not an integer x100.
  return { lcpMs: lcp, cls, inpMs: inp, ttfbMs: ttfb };
}
