import type {
  CategoryScore,
  SignalStatus,
} from "@/server/services/seo-check/types";
import type { DeepCategoryScore } from "@/server/services/seo-check/deep-types";
import type { Locale } from "@/client/i18n/config";
import { cn } from "@/client/ui/lib/utils";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { formatScanDate } from "./report-format";
import { ScoreGauge } from "./ScoreGauge";
import {
  BAND_BADGE,
  BAND_FILL,
  scoreBand,
  scoreGrade,
  scoreHeadline,
} from "./score-presentation";
import { ReportBadge, VerdictCounts } from "./VerdictBadge";

/**
 * The report's opening statement, for the Lite and the Deep tier alike: the
 * score, the sentence that interprets it, the address it is about, the shape
 * of the findings, and where the points went.
 */
export function ReportSummary({
  score,
  url,
  facts = [],
  counts,
  categoryScores,
  fetchedAt,
  as: Heading = "p",
  locale,
}: {
  score: number;
  url: string;
  /** Short facts under the address, e.g. how many pages were crawled. */
  facts?: string[];
  counts: Record<SignalStatus, number>;
  categoryScores: readonly (CategoryScore | DeepCategoryScore)[];
  /** When the crawler fetched the page: the run these scores describe. */
  fetchedAt: string;
  /** "h1" where this card opens the page. */
  as?: "h1" | "p";
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale];
  const grade = scoreGrade(score);
  const issueCount = counts.fail + counts.warn;

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="grid items-center gap-6 p-5 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_minmax(17rem,20rem)] lg:gap-8">
        <ScoreGauge score={score} locale={locale} />

        <div className="min-w-0 text-center md:text-left">
          <Heading className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">
            {scoreHeadline(score, issueCount, locale)}
          </Heading>
          <p className="mt-1.5 text-sm break-all text-muted-foreground">
            {url}
          </p>
          {facts.length > 0 ? (
            <p className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground md:justify-start">
              {facts.map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap justify-center gap-1.5 md:justify-start">
            <ReportBadge className={BAND_BADGE[scoreBand(score)]}>
              {copy.gauge.gradeAria(grade)}
            </ReportBadge>
            <VerdictCounts counts={counts} locale={locale} />
          </div>
        </div>

        {categoryScores.length > 0 ? (
          <ul
            aria-label={copy.deepReport.categoriesGroupLabel}
            className="grid gap-3.5 border-t border-border pt-5 md:col-span-2 md:grid-cols-2 md:gap-x-8 lg:col-span-1 lg:grid-cols-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8"
          >
            {categoryScores.map((category) => (
              <li key={category.category}>
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span>{copy.categoryLabels[category.category]}</span>
                  <span className="font-medium tabular-nums">
                    {category.score}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-foreground/9">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      BAND_FILL[scoreBand(category.score)],
                    )}
                    style={{ width: `${category.score}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* The one score cluster here that is not Google's. Unlabelled, a reader
          checks it against Lighthouse, finds different numbers, and stops
          believing the rest of the page. */}
      <p className="border-t border-border bg-muted/40 px-5 py-2.5 text-xs text-muted-foreground sm:px-6">
        {copy.provenance.ownCrawler} ·{" "}
        {copy.provenance.measuredAt(formatScanDate(fetchedAt, locale))}
      </p>
    </section>
  );
}
