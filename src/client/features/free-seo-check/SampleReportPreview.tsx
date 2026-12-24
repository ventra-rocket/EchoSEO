import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { Locale } from "@/client/i18n/config";
import { cn } from "@/client/ui/lib/utils";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import type { LandingCopy, SampleSignalStatus } from "./landing-copy";
import { ScoreDial } from "./ScoreGauge";
import {
  BAND_BADGE,
  STATUS_BADGE,
  STATUS_TEXT,
  scoreBand,
  scoreGrade,
} from "./score-presentation";
import { ReportBadge } from "./VerdictBadge";

// Same icon-per-status vocabulary as the real SignalRow, so the sample teaches
// the visitor how to read the report they are about to get. The icon shape and
// the verdict badge both carry the status — color is never the only signal.
const STATUS_ICON: Record<SampleSignalStatus, LucideIcon> = {
  pass: CheckCircle2,
  warn: AlertTriangle,
  fail: XCircle,
};

/**
 * Fixed illustrative score. 72 lands in the "fair" band on purpose: it shows
 * the amber mid-state (not a flattering green, not an alarming red) and matches
 * the 2-of-4 issues in the sample rows.
 */
const SAMPLE_SCORE = 72;

/**
 * A static "what you get" preview of the Lite report, shown before any check
 * runs: the real report's dial, badges and rows with fixed sample numbers from
 * `LANDING_COPY`. The card is labelled as a sample both visibly (badge) and for
 * assistive tech (the section's accessible name), so it can never be mistaken
 * for a real result. Deliberately animation-free: motion is the real report's
 * reward.
 */
export function SampleReportPreview({
  copy,
  locale,
}: {
  copy: LandingCopy;
  locale: Locale;
}) {
  const sample = copy.samplePreview;

  return (
    <section
      aria-label={sample.label}
      className="mx-auto w-full max-w-6xl px-4 pt-16 sm:px-6 sm:pt-20"
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {sample.heading}
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
          {copy.intro}
        </p>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-2.5 sm:px-5">
          <span className="truncate text-[13px] text-muted-foreground">
            {copy.urlPlaceholder}
          </span>
          <ReportBadge className="bg-muted text-muted-foreground ring-1 ring-border">
            {sample.label}
          </ReportBadge>
        </div>

        <div className="grid md:grid-cols-[17rem_minmax(0,1fr)]">
          <div className="flex flex-col items-center justify-center gap-4 border-b border-border p-6 md:border-r md:border-b-0">
            <ScoreDial score={SAMPLE_SCORE} locale={locale} />
            <ReportBadge className={BAND_BADGE[scoreBand(SAMPLE_SCORE)]}>
              {CHECK_RESULT_COPY[locale].gauge.gradeAria(
                scoreGrade(SAMPLE_SCORE),
              )}
            </ReportBadge>
            <p className="text-center text-[13px] text-balance text-muted-foreground">
              {sample.scoreCaption}
            </p>
          </div>

          <ul className="divide-y divide-border">
            {sample.rows.map((row) => {
              const Icon = STATUS_ICON[row.status];
              return (
                <li
                  key={row.id}
                  className="flex items-center gap-3 px-4 py-4 sm:px-5"
                >
                  <Icon
                    className={cn("size-4.5 shrink-0", STATUS_TEXT[row.status])}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {row.label}
                    </span>
                    {/* Wraps rather than truncates: the measured value is the
                        point of the row, and the copy is bounded sample text. */}
                    <span className="mt-0.5 block text-[13px] text-muted-foreground">
                      {row.detail}{" "}
                      <code className="ml-1 font-mono text-xs">{row.id}</code>
                    </span>
                  </div>
                  <ReportBadge className={STATUS_BADGE[row.status]}>
                    {sample.statusLabels[row.status]}
                  </ReportBadge>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="border-t border-border bg-muted/40 px-4 py-2.5 text-center text-xs text-muted-foreground sm:px-5">
          {sample.footnote}
        </p>
      </div>
    </section>
  );
}
