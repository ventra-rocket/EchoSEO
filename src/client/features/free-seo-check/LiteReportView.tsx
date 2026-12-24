import type { LiteReport } from "@/server/services/seo-check/types";
import type { Locale } from "@/client/i18n/config";
import { DeepRequestForm } from "./DeepRequestForm";
import { DeepTierPausedNotice } from "./DeepTierPitch";
import { FindingsCard } from "./FindingsCard";
import { PageReadPanel } from "./PageReadPanel";
import { REPORT_COLUMNS } from "./report-layout";
import { ReportSummary } from "./ReportSummary";
import { SiteScreenshot } from "./SiteScreenshot";
import { triageSignals } from "./triage";

/**
 * The Lite result.
 *
 * Ordered by what the reader needs, not by how the rule catalogs happen to be
 * concatenated: the score and the shape of the findings, then what needs
 * attention worst-first with every fix already open, then the evidence behind
 * it (what was read, what was loaded). At `lg` the deep check — the one thing a
 * visitor can do next — stays in view beside the findings; on a phone it comes
 * last, once there is something to act on.
 */
export function LiteReportView({
  report,
  deepAvailable,
  locale,
  warmInactiveStrategy = true,
  headingLevel = "h3",
}: {
  report: LiteReport;
  /** False while the Deep tier's kill-switch is on — offer nothing rather than a form that refuses. */
  deepAvailable: boolean;
  locale: Locale;
  /**
   * Threaded to the visual panel. Defaults true because this view's home is
   * the inline result of a check that just ran: eagerly mounting both
   * strategies' captures IS the pre-warm (exactly two renders, and only for
   * a check that succeeded). The `/c/` share page passes false — a stranger
   * opening a forwarded link must not spend two render-ceiling slots.
   */
  warmInactiveStrategy?: boolean;
  /** Level of the card titles: under the landing's report H2, or an H1. */
  headingLevel?: "h2" | "h3";
}) {
  const { actionable, passed, counts } = triageSignals(report.signals);
  const metricCount = report.deepTeaser.coreWebVitalsMetricCount;

  return (
    <div className="space-y-6">
      <ReportSummary
        score={report.overallScore}
        url={report.finalUrl}
        counts={counts}
        categoryScores={report.categoryScores}
        fetchedAt={report.fetchedAt}
        locale={locale}
      />

      <div className={REPORT_COLUMNS}>
        <div className="min-w-0 space-y-6">
          <FindingsCard
            actionable={actionable}
            passed={passed}
            as={headingLevel}
            locale={locale}
          />
          <PageReadPanel
            pageSummary={report.pageSummary}
            as={headingLevel}
            locale={locale}
          />
          {/* Below the findings: it loads from a live capture service and can
              spend thirty seconds as an empty frame. The lab panel (free
              Lighthouse scores + lab CWV) rides under each tab — founder
              decision; the Deep pitch sells the crawl/field data instead. */}
          <SiteScreenshot
            pageUrl={report.finalUrl}
            as={headingLevel}
            locale={locale}
            warmInactiveStrategy={warmInactiveStrategy}
            showLabPanel
          />
        </div>

        <div className="min-w-0 lg:sticky lg:top-20">
          {deepAvailable ? (
            // Deep-check the URL the report actually landed on, not the raw input —
            // it's what the visitor is looking at, redirects and all.
            <DeepRequestForm
              url={report.finalUrl}
              metricCount={metricCount}
              as={headingLevel}
              locale={locale}
            />
          ) : (
            <DeepTierPausedNotice
              metricCount={metricCount}
              as={headingLevel}
              locale={locale}
            />
          )}
        </div>
      </div>
    </div>
  );
}
