import { useState } from "react";
import type { DeepReport } from "@/server/services/seo-check/deep-types";
import type { Locale } from "@/client/i18n/config";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { formatScanDate } from "./report-format";
import { MetricGrid } from "./MetricGrid";
import { CWV_METRICS, metricTone } from "./score-summary";
import {
  desktopLab,
  hasLabData,
  mobileLab,
  type StrategyKey,
  type StrategyLab,
} from "./strategy-lab";

const STRATEGIES: readonly StrategyKey[] = ["mobile", "desktop"];

const PSI_KEYS: (keyof DeepReport["psiScores"])[] = [
  "performance",
  "seo",
  "accessibility",
  "bestPractices",
];

/**
 * One strategy's lab groups: Core Web Vitals, then the Lighthouse scores.
 *
 * Each group names its source and the instant it was measured. These are the
 * numbers readers re-run in their own browser, so an unlabelled cluster invites
 * exactly the comparison it cannot survive.
 */
function LabGroups({
  lab,
  strategy,
  fetchedAt,
  locale,
}: {
  lab: StrategyLab;
  /** Which form factor PSI was asked for — it decides the throttle line. */
  strategy: StrategyKey;
  /** The report's fetch instant: one PSI call per report, so one timestamp. */
  fetchedAt: string;
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale];
  const psiPresent = PSI_KEYS.filter((key) => lab.psiScores[key] !== null);
  // A const so the JSX conditional narrows away the null for the cells below.
  const cwv = lab.coreWebVitals;
  const measured = copy.provenance.measuredAt(
    formatScanDate(fetchedAt, locale),
  );
  const psiSource =
    strategy === "desktop"
      ? copy.provenance.psiDesktop
      : copy.provenance.psiMobile;

  return (
    <>
      {cwv ? (
        <div>
          <div className="px-4 py-3.5 sm:px-5">
            {/* "Core Web Vitals" is the Google product term in every locale. */}
            <h2 className="text-[15px] font-semibold tracking-tight">
              Core Web Vitals
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {lab.cwvSource === "field"
                ? copy.coreWebVitals.sourceField
                : copy.coreWebVitals.sourceLab}{" "}
              · {measured}
            </p>
          </div>
          <MetricGrid
            narrow
            metrics={CWV_METRICS.map((metric) => ({
              label: metric.label,
              value: metric.format(cwv[metric.key]),
              tone: metricTone(
                cwv[metric.key],
                metric.good,
                metric.needsImprovement,
              ),
            }))}
          />
        </div>
      ) : null}

      {psiPresent.length > 0 ? (
        <div>
          <div className="px-4 py-3.5 sm:px-5">
            {/* Product name — never translated. */}
            <h2 className="text-[15px] font-semibold tracking-tight">
              Google Lighthouse
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {psiSource} · {measured}
            </p>
          </div>
          <MetricGrid
            narrow
            metrics={psiPresent.map((key) => ({
              label: copy.deepReport.psiLabels[key],
              value: lab.psiScores[key],
            }))}
          />
        </div>
      ) : null}
    </>
  );
}

/**
 * The Deep report's lab panel (Core Web Vitals + Lighthouse) with Di động /
 * Máy tính tabs. Mobile is the default and the SCORED strategy — the desktop
 * tab is a comparative display and says so. Reports stored before desktop
 * capture existed get no tab bar, just their mobile groups and an unobtrusive
 * note; the crawl/issues/GEO sections are form-factor-agnostic and live
 * entirely outside this panel.
 */
export function StrategyLabPanel({
  report,
  locale,
}: {
  report: DeepReport;
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale].strategyTabs;
  const provenance = CHECK_RESULT_COPY[locale].provenance;
  const [active, setActive] = useState<StrategyKey>("mobile");
  const mobile = mobileLab(report);
  const desktop = desktopLab(report);

  // No desktop capture and no mobile lab data either (PSI withheld everything):
  // these reports rendered no lab groups before, so keep rendering nothing.
  if (!desktop && !hasLabData(mobile)) return null;

  const activeStrategy: StrategyKey =
    active === "desktop" && desktop ? "desktop" : "mobile";
  const activeLab = activeStrategy === "desktop" && desktop ? desktop : mobile;

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      {desktop ? (
        <div className="border-b border-border px-4 py-3 sm:px-5">
          <SegmentedControl
            role="tablist"
            aria-label={copy.ariaLabel}
            options={STRATEGIES.map((key) => ({
              value: key,
              label: key === "mobile" ? copy.mobileTab : copy.desktopTab,
            }))}
            value={active}
            onValueChange={(value) =>
              setActive(value === "desktop" ? "desktop" : "mobile")
            }
          />
          {active === "desktop" ? (
            <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
              {copy.desktopComparativeNote}
            </p>
          ) : null}
        </div>
      ) : null}

      {hasLabData(activeLab) ? (
        <LabGroups
          lab={activeLab}
          strategy={activeStrategy}
          fetchedAt={report.fetchedAt}
          locale={locale}
        />
      ) : (
        <p className="border-b border-border px-4 py-3.5 text-[13px] text-muted-foreground sm:px-5">
          {copy.noStrategyData}
        </p>
      )}

      {/* Always visible, never a tooltip: this is the answer to "why doesn't
          this match the Lighthouse I just ran?", and a reader who cannot find
          it discounts every number above it. */}
      <div className="space-y-1.5 bg-muted/40 px-4 py-3.5 text-xs leading-relaxed text-muted-foreground sm:px-5">
        <p>{provenance.localRunDiffers}</p>
        {!desktop ? <p>{copy.desktopNotCaptured}</p> : null}
      </div>
    </section>
  );
}
