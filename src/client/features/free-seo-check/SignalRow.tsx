import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { Signal, SignalStatus } from "@/server/services/seo-check/types";
import type { DeepSignal } from "@/server/services/seo-check/deep-types";
import type { Locale } from "@/client/i18n/config";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { ReportBadge } from "./VerdictBadge";
import { STATUS_BADGE, STATUS_TEXT } from "./score-presentation";
import { formatMeasurement } from "./format-measurement";
import { summarizeHeadingOutline } from "./heading-outline";

const STATUS_ICON: Record<SignalStatus, LucideIcon> = {
  pass: CheckCircle2,
  warn: AlertTriangle,
  fail: XCircle,
};

const SUMMARY = cn(
  "flex w-fit cursor-pointer list-none items-center gap-1 rounded-md py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden",
  focusRing,
);

/**
 * One signal row: severity icon + human label + measured value + machine id +
 * status badge. Non-passing signals expand to the numbered fix steps and the
 * Google-cited guidance behind the rule.
 *
 * That block starts OPEN. It used to open only for the single worst finding,
 * which is why the report read as "no different from Google PageSpeed": the one
 * thing PageSpeed does not give you — the steps, and Google's own words behind
 * them — was behind a click on every other row. Passing rows still render no
 * block at all, so the page only grows by what the reader actually has to fix.
 * The disclosure stays a `<details>`, so anything read can be folded away.
 *
 * Lite and Deep signals differ only in how wide their `category` enum is, which
 * this row never reads — so it renders either.
 */
export function SignalRow({
  signal,
  locale,
}: {
  signal: Signal | DeepSignal;
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale].signal;
  const outlineCopy = CHECK_RESULT_COPY[locale].headingOutline;
  const Icon = STATUS_ICON[signal.status];

  // The heading-order rule's evidence is the outline as written — on a
  // heading-heavy page that is hundreds of "H3 ›" tokens, which rendered in
  // the row header filled multiple phone screens and buried "How to fix
  // this". Show the reader what they need (count + where the first skip is)
  // and keep the raw outline reachable behind its own disclosure. A
  // measurement that fails to parse as an outline falls through to the
  // verbatim rendering every other measurement gets.
  const outlineSummary =
    signal.id === "structure-heading-order" &&
    signal.measurement?.kind === "text"
      ? summarizeHeadingOutline(signal.measurement.value)
      : null;

  return (
    // The status is on the element so a test can assert ORDER, not just
    // presence — "the failure is first" is the whole point of the sort.
    <div data-signal-status={signal.status} className="px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <Icon
          className={cn("mt-0.5 size-4.5 shrink-0", STATUS_TEXT[signal.status])}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-pretty">{signal.label}</div>
          {/* The measured value sits beside the machine id, which is what
              makes a row scannable: the verdict says "warn", this says what
              the page actually had. Absent on a rule with nothing to report,
              and on any report persisted before measurements existed. */}
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[13px] text-muted-foreground">
            {signal.measurement ? (
              <span
                data-measurement
                className="min-w-0 break-words text-foreground/80 tabular-nums"
              >
                {outlineSummary
                  ? [
                      outlineCopy.headingCount(outlineSummary.headingCount),
                      ...(outlineSummary.firstSkip
                        ? [
                            outlineCopy.firstSkip(
                              outlineSummary.firstSkip.from,
                              outlineSummary.firstSkip.to,
                            ),
                          ]
                        : []),
                    ].join(" · ")
                  : formatMeasurement(signal.measurement, locale)}
              </span>
            ) : null}
            <code className="font-mono text-xs break-all">{signal.id}</code>
          </div>
        </div>
        <ReportBadge className={STATUS_BADGE[signal.status]}>
          {copy.statusBadge[signal.status]}
        </ReportBadge>
      </div>

      {outlineSummary && signal.measurement?.kind === "text" ? (
        <details className="group/outline mt-2 sm:pl-7.5">
          <summary className={SUMMARY}>
            <ChevronRight
              className="size-3.5 transition-transform group-open/outline:rotate-90"
              aria-hidden="true"
            />
            {outlineCopy.viewFullOutline}
          </summary>
          {/* Bounded and wrapping: the outline is the one measurement that can
              run to hundreds of tokens, so it scrolls inside its own box
              instead of stretching the card or the viewport. */}
          <p className="mt-1.5 max-h-48 overflow-y-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed break-words whitespace-normal text-muted-foreground">
            {signal.measurement.value}
          </p>
        </details>
      ) : null}

      {signal.status !== "pass" ? (
        <details className="group mt-2 sm:pl-7.5" open>
          <summary className={SUMMARY}>
            <ChevronRight
              className="size-3.5 transition-transform group-open:rotate-90"
              aria-hidden="true"
            />
            {copy.howToFix}
          </summary>
          <div className="mt-1.5 space-y-3 text-sm leading-relaxed">
            <p className="text-pretty">{signal.problem}</p>
            <ol className="space-y-2 rounded-xl bg-muted/60 p-3.5">
              {signal.fixSteps.map((step, index) => (
                <li key={index} className="flex gap-2.5">
                  <span
                    className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-card text-[11px] font-medium text-muted-foreground tabular-nums ring-1 ring-border"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 break-words">{step}</span>
                </li>
              ))}
            </ol>
            {/* Only the chrome is localized — `guideQuote` is Google's
                verbatim English text, and the VI copy names Google as the
                source so the quote reads as citation, not our prose. */}
            <p className="border-l-2 border-border pl-3 text-[13px] text-muted-foreground">
              {copy.guidancePrefix}
              <a
                href={signal.googleSourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className={cn(
                  "rounded-sm font-medium text-primary underline-offset-2 hover:underline",
                  focusRing,
                )}
              >
                {copy.guidanceLinkText}
              </a>
              {copy.guidanceReviewed(signal.lastReviewedDate)}&ldquo;
              {signal.guideQuote}&rdquo;
            </p>
          </div>
        </details>
      ) : null}
    </div>
  );
}
