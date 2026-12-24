import type { Locale } from "@/client/i18n/config";
import { Skeleton } from "@/client/ui/skeleton";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { MetricGrid } from "./MetricGrid";
import { metricTone } from "./score-summary";
import { FREE_LAB_METRICS } from "./lab-metrics";
import { formatScanDate } from "./report-format";
import type { VisualLabData } from "./filmstrip-bundle";

const SCORE_KEYS = [
  "performance",
  "seo",
  "accessibility",
  "bestPractices",
] as const;

/**
 * The FREE lab panel under a strategy's capture: the four Lighthouse category
 * scores and the lab Core Web Vitals from the visual bundle, in the same cells
 * as the Deep report's lab panel so the two surfaces read as one system. It
 * sits inside the capture's card, so it draws rules, not a box of its own.
 *
 * Honesty rules this component exists to enforce: the caption/source line
 * always say "homepage · lab" (the render targets the origin root — this is
 * never the checked page's measurement, and never CrUX field data), and the
 * `inpMs` slot is labelled TBT with TBT cutoffs (see `lab-metrics.ts`).
 *
 * The CWV block is all-or-nothing upstream, so a scores-only bundle is a
 * normal state, not a failure — the panel just renders one group. While the
 * shared bundle fetch is unsettled it holds a skeleton; a bundle that never
 * materializes collapses to the same quiet one-liner the strategy tabs
 * already use for missing lab data.
 */
export function LabPanel({
  lab,
  settled,
  locale,
}: {
  lab: VisualLabData | null;
  settled: boolean;
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale];

  if (!lab) {
    if (!settled) {
      return (
        <div className="border-t border-border p-4 sm:p-5" aria-hidden="true">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-4 h-14 w-full rounded-xl" />
        </div>
      );
    }
    return (
      <p className="border-t border-border px-4 py-3.5 text-[13px] text-muted-foreground sm:px-5">
        {copy.strategyTabs.noStrategyData}
      </p>
    );
  }

  const scores = SCORE_KEYS.filter((key) => lab.scores[key] !== null);
  const cwv = lab.coreWebVitals;

  return (
    <section
      aria-label={copy.labPanel.ariaLabel}
      className="border-t border-border"
    >
      {scores.length > 0 ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3.5 sm:px-5">
            {/* Product name — never translated. */}
            <h3 className="text-sm font-medium">Google Lighthouse</h3>
            <span className="text-xs text-muted-foreground">
              {copy.labPanel.caption}
            </span>
          </div>
          <MetricGrid
            metrics={scores.map((key) => ({
              label: copy.deepReport.psiLabels[key],
              value: lab.scores[key],
            }))}
          />
        </>
      ) : null}

      {cwv ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3.5 sm:px-5">
            {/* "Core Web Vitals" is the Google product term in every locale. */}
            <h3 className="text-sm font-medium">Core Web Vitals</h3>
            {scores.length === 0 ? (
              <span className="text-xs text-muted-foreground">
                {copy.labPanel.caption}
              </span>
            ) : null}
          </div>
          <MetricGrid
            metrics={FREE_LAB_METRICS.map((metric) => ({
              label: metric.label,
              value: metric.format(cwv[metric.key]),
              tone: metricTone(
                cwv[metric.key],
                metric.good,
                metric.needsImprovement,
              ),
            }))}
          />
        </>
      ) : null}

      <div className="space-y-1.5 bg-muted/40 px-4 py-3.5 text-xs leading-relaxed text-muted-foreground sm:px-5">
        {cwv ? <p>{copy.labPanel.tbtNote}</p> : null}
        <p>
          {copy.provenance.psiMobile}
          {lab.capturedAt
            ? ` · ${copy.labPanel.capturedAt(formatScanDate(lab.capturedAt, locale))}`
            : null}
        </p>
        <p>{copy.labPanel.sourceLine}</p>
        {/* Always visible, never a tooltip: this is the answer to "why doesn't
            this match the Lighthouse I just ran?", and a reader who cannot find
            it discounts every number above it. */}
        <p>{copy.provenance.localRunDiffers}</p>
      </div>
    </section>
  );
}
