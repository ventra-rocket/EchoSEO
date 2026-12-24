import type { DeepReport } from "@/server/services/seo-check/deep-types";
import type { Locale } from "@/client/i18n/config";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { FindingsCard } from "./FindingsCard";
import { GeoSection } from "./GeoSection";
import { ReportCard } from "./ReportCard";
import { ReportSummary } from "./ReportSummary";
import { SiteScreenshot } from "./SiteScreenshot";
import { StrategyLabPanel } from "./StrategyLabPanel";
import { formatScanDate, pagePathOnly } from "./report-format";
import { REPORT_COLUMNS } from "./report-layout";
import { triageSignals } from "./triage";

/**
 * Composes the full Deep report. Deliberately renders report data only — the
 * lead's email never reaches this page (see report-view.ts): anyone holding the
 * link can read whatever is here.
 *
 * Same shape as the Lite result: the summary on top, then the findings beside
 * the lab numbers, because this is the artifact someone forwards to whoever has
 * to act on it.
 */
export function DeepReportView({
  report,
  locale,
}: {
  report: DeepReport;
  locale: Locale;
}) {
  const { deepReport: copy, reportBand } = CHECK_RESULT_COPY[locale];
  // Same ordering the Lite result uses: worst first, every finding's fix steps
  // open, passing checks folded. Burying the failures costs more here, not less.
  const primary = triageSignals(report.signals);
  const otherPages = report.pages.slice(1);

  return (
    <div className="space-y-6">
      <ReportSummary
        as="h1"
        score={report.overallScore}
        url={report.finalUrl}
        facts={[
          reportBand.scanned(formatScanDate(report.fetchedAt, locale)),
          reportBand.pagesCrawled(report.crawl.pagesCrawled),
        ]}
        counts={primary.counts}
        categoryScores={report.categoryScores}
        fetchedAt={report.fetchedAt}
        locale={locale}
      />

      <div className={REPORT_COLUMNS}>
        <div className="min-w-0 space-y-6">
          <FindingsCard
            actionable={primary.actionable}
            passed={primary.passed}
            description={
              report.crawl.pagesCrawled > 1
                ? `${copy.checksHeading} ${copy.primaryPageSuffix}`
                : undefined
            }
            locale={locale}
          />

          {/* Above the page capture on purpose: these five rules are the clearest
              proof that this report is not a Lighthouse reprint — Lighthouse has
              no AI-search checks at all. Below a frame that spends ~30s loading,
              the differentiator was the last thing anyone saw. */}
          {report.geo ? <GeoSection geo={report.geo} locale={locale} /> : null}

          {/* Below the findings, as on the Lite result: it loads from a live
              capture service and can spend ~30s empty; above them it pushed
              every finding below the fold. */}
          <SiteScreenshot pageUrl={report.finalUrl} locale={locale} />

          {otherPages.length > 0 ? (
            <ReportCard title={copy.otherPagesHeading(otherPages.length)}>
              <ul className="divide-y divide-border">
                {otherPages.map((page) => {
                  const pageIssues = page.signals.filter(
                    (signal) => signal.status !== "pass",
                  ).length;
                  return (
                    <li
                      key={page.url}
                      className="flex items-center gap-4 px-4 py-3 text-sm sm:px-5"
                    >
                      {/* Path only: every row shares the report's host, so full
                          URLs truncated to the same prefix and the list said
                          nothing. The full URL stays reachable as the title. */}
                      <span
                        className="min-w-0 flex-1 truncate"
                        title={page.url}
                      >
                        {pagePathOnly(page.url)}
                      </span>
                      <span className="shrink-0 text-[13px] text-muted-foreground">
                        {pageIssues === 0
                          ? copy.noIssues
                          : copy.issuesToFix(pageIssues)}
                      </span>
                      <span className="w-8 shrink-0 text-right font-semibold tabular-nums">
                        {page.overallScore}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </ReportCard>
          ) : null}
        </div>

        <div className="min-w-0 lg:sticky lg:top-20">
          <StrategyLabPanel report={report} locale={locale} />
        </div>
      </div>
    </div>
  );
}
