/**
 * Pure presentation helpers for the Lite report UI.
 *
 * Maps a 0-100 score to a visual band (color) + letter grade, and maps a
 * signal status to its icon/badge colors. Kept framework-free and deterministic
 * so components stay thin and these can be unit-tested if needed.
 */
import type { SignalStatus } from "@/server/services/seo-check/types";
import type { Locale } from "@/client/i18n/config";
import { CHECK_RESULT_COPY } from "./check-result-copy";

type ScoreBand = "good" | "fair" | "poor";

/** Color band for a score: good (green) ≥80, fair (amber) 60-79, poor (red) <60. */
export function scoreBand(score: number): ScoreBand {
  if (score >= 80) return "good";
  if (score >= 60) return "fair";
  return "poor";
}

/** Letter grade A-F for a score. */
export function scoreGrade(score: number): string {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

/** Badge tint per band, for the grade. */
export const BAND_BADGE: Record<ScoreBand, string> = {
  good: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  fair: "bg-amber-500/14 text-amber-800 dark:text-amber-300",
  poor: "bg-red-500/12 text-red-700 dark:text-red-300",
};

/** The dial's arc per band. */
export const BAND_STROKE: Record<ScoreBand, string> = {
  good: "stroke-emerald-500",
  fair: "stroke-amber-500",
  poor: "stroke-red-500",
};

/** Fill of a small score bar per band. */
export const BAND_FILL: Record<ScoreBand, string> = {
  good: "bg-emerald-500",
  fair: "bg-amber-500",
  poor: "bg-red-500",
};

/** Row icon colour per signal status. */
export const STATUS_TEXT: Record<SignalStatus, string> = {
  pass: "text-emerald-600 dark:text-emerald-400",
  warn: "text-amber-600 dark:text-amber-400",
  fail: "text-red-600 dark:text-red-400",
};

/** Verdict chip per signal status: a tint with dark ink, readable in both themes. */
export const STATUS_BADGE: Record<SignalStatus, string> = {
  pass: BAND_BADGE.good,
  warn: BAND_BADGE.fair,
  fail: BAND_BADGE.poor,
};

/** Short human summary shown under the gauge, in the visitor's language. */
export function scoreHeadline(
  score: number,
  issueCount: number,
  locale: Locale,
): string {
  const copy = CHECK_RESULT_COPY[locale].headline;
  if (issueCount === 0) return copy.none;
  const band = scoreBand(score);
  if (band === "good") return copy.good(issueCount);
  if (band === "fair") return copy.fair(issueCount);
  return copy.needsWork(issueCount);
}
