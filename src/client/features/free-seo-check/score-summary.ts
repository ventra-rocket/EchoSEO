/**
 * How the Core Web Vitals are read and coloured. The thresholds are the part a
 * refactor can silently break, so they live in a plain module with unit tests.
 */
import type { DeepReport } from "@/server/services/seo-check/deep-types";

type CoreWebVitals = NonNullable<DeepReport["coreWebVitals"]>;

/**
 * Google's own "good" thresholds — the same ones PageSpeed Insights scores
 * against, so a visitor comparing the two sees matching verdicts.
 * https://web.dev/articles/defining-core-web-vitals-thresholds
 */
export const CWV_METRICS: {
  key: keyof CoreWebVitals;
  label: string;
  good: number;
  needsImprovement: number;
  format: (value: number) => string;
}[] = [
  {
    key: "lcpMs",
    label: "LCP",
    good: 2500,
    needsImprovement: 4000,
    format: (value) => `${(value / 1000).toFixed(1)}s`,
  },
  {
    key: "inpMs",
    label: "INP",
    good: 200,
    needsImprovement: 500,
    format: (value) => `${Math.round(value)}ms`,
  },
  {
    key: "cls",
    label: "CLS",
    good: 0.1,
    needsImprovement: 0.25,
    format: (value) => value.toFixed(2),
  },
  {
    key: "ttfbMs",
    label: "TTFB",
    good: 800,
    needsImprovement: 1800,
    format: (value) => `${Math.round(value)}ms`,
  },
];

/** Verdict color for a measured CWV value against its two thresholds. */
export function metricTone(
  value: number,
  good: number,
  needsImprovement: number,
): "text-success" | "text-warning" | "text-error" {
  if (value <= good) return "text-success";
  if (value <= needsImprovement) return "text-warning";
  return "text-error";
}
