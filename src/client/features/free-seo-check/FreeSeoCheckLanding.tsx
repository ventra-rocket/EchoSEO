import {
  FREE_SEO_CHECK_LANDING_PATH,
  FREE_SEO_CHECK_VI_LANDING_PATH,
} from "@/shared/free-seo-check";
import type { Locale } from "@/client/i18n/config";
import { CheckForm } from "./CheckForm";
import { LiteReportView } from "./LiteReportView";
import { ScanSection } from "./ReportSkeleton";
import { LandingContent } from "./LandingContent";
import { SampleReportPreview } from "./SampleReportPreview";
import { LANDING_COPY } from "./landing-copy";
import { LanguageSwitch, PublicShell } from "./PublicShell";
import { ShareLinkRow } from "./ShareLinkRow";
import { useFreeCheck } from "./use-free-check";

/**
 * The public checker landing, rendered by both the English `/free-seo-check` and
 * the Vietnamese `/vi/kiem-tra-seo` routes. All user-facing text comes from
 * `LANDING_COPY[locale]`, chosen from the URL (not a cookie), so the server
 * renders the right language deterministically and the page is a valid hreflang
 * target. The interactive report views below take the same `locale`, and the
 * check request sends it so the server localizes the signal text too.
 */
export function FreeSeoCheckLanding({ locale }: { locale: Locale }) {
  const copy = LANDING_COPY[locale];
  const check = useFreeCheck(locale, copy);
  const { status, result } = check;
  const otherLocale: Locale = locale === "en" ? "vi" : "en";

  return (
    <PublicShell
      locale={locale}
      footerLine={copy.footerProductLine}
      action={
        <LanguageSwitch
          href={
            otherLocale === "vi"
              ? FREE_SEO_CHECK_VI_LANDING_PATH
              : FREE_SEO_CHECK_LANDING_PATH
          }
          locale={otherLocale}
          label={copy.languageSwitchLabel}
          ariaLabel={copy.languageSwitchAria}
        />
      }
      skipLink={
        // Visually hidden until focused; every visual style lives under
        // `focus:` so the sr-only clip rules have nothing to fight.
        <a
          href="#fsc-main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
        >
          {copy.skipToContent}
        </a>
      }
    >
      <main id="fsc-main" tabIndex={-1} className="flex-1 outline-none">
        <div className="mx-auto max-w-3xl px-4 pt-14 text-center sm:px-6 sm:pt-20">
          <p className="text-sm font-medium text-primary">{copy.heroEyebrow}</p>
          {/* One contiguous string on purpose: the SSR tripwire greps the raw
              HTML for it, and it is the exact-match keyword. `text-balance`
              (not an NBSP, which would change the string) keeps the Vietnamese
              heading from breaking inside "miễn phí" at 390. */}
          <h1 className="mt-3 text-[2.75rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-6xl">
            {copy.heroHeading}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            {copy.heroSubtitleBefore}
            <span className="font-medium text-foreground">
              {copy.heroSubtitleAccent}
            </span>
            {copy.heroSubtitleAfter}
          </p>
          <div className="mx-auto mt-8 max-w-2xl">
            <CheckForm check={check} copy={copy} locale={locale} />
          </div>
        </div>

        {/* The result renders directly under the form — DOM order and screen
            order both — and breaks out of the prose column. It used to render
            after the editorial content, some 2,000px down, where a successful
            scan was indistinguishable from "nothing happened". The section is
            labelled by a real H2 (the page H1 → report H2 → subsection H3
            outline), which is also the focus target after a successful scan. */}
        {status === "done" && result ? (
          <section
            aria-labelledby="fsc-report-heading"
            className="mx-auto w-full max-w-6xl px-4 pt-12 pb-16 sm:px-6"
          >
            <h2
              id="fsc-report-heading"
              tabIndex={-1}
              className="scroll-mt-20 text-2xl font-semibold tracking-tight outline-none"
            >
              {copy.reportHeading}
            </h2>
            <div className="mt-5 space-y-6">
              {/* Keyed by the check id so a second check resets the copied
                  state instead of inheriting the previous confirmation. */}
              {result.checkId ? (
                <ShareLinkRow
                  key={result.checkId}
                  checkId={result.checkId}
                  locale={locale}
                />
              ) : null}
              <LiteReportView
                report={result.report}
                deepAvailable={result.deepAvailable}
                locale={locale}
              />
            </div>
          </section>
        ) : status === "loading" ? (
          <ScanSection
            url={check.url}
            locale={locale}
            heading={copy.scanHeading}
          />
        ) : (
          /* The sample and editorial content carry the initial landing (and
             its SSR/SEO weight), but once a real report exists they would sit
             between the reader and their result — a look-alike sample report
             is actively confusing next to a real one — so the whole block
             yields to the report. It returns when the state resets. */
          <>
            <SampleReportPreview copy={copy} locale={locale} />
            <LandingContent copy={copy} />
          </>
        )}
      </main>
    </PublicShell>
  );
}
