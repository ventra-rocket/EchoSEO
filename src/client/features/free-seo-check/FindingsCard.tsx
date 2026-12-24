import { CheckCircle2, ChevronRight } from "lucide-react";
import type { Signal } from "@/server/services/seo-check/types";
import type { DeepSignal } from "@/server/services/seo-check/deep-types";
import type { Locale } from "@/client/i18n/config";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { ReportCard } from "./ReportCard";
import { STATUS_TEXT } from "./score-presentation";
import { SignalRow } from "./SignalRow";

/**
 * What to fix, worst first, every fix already open. Passing checks sit folded
 * in the last row: "what did you check?" is a fair question, and a tool that
 * hides its passing checks invites the suspicion that it did not run them.
 */
export function FindingsCard({
  actionable,
  passed,
  description,
  as,
  locale,
}: {
  actionable: readonly (Signal | DeepSignal)[];
  passed: readonly (Signal | DeepSignal)[];
  description?: string;
  as?: "h2" | "h3";
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale].triage;

  return (
    <ReportCard title={copy.checksHeading} description={description} as={as}>
      <div className="divide-y divide-border">
        {actionable.length === 0 ? (
          <p className="flex items-center gap-2.5 px-4 py-4 text-sm sm:px-5">
            <CheckCircle2
              className={cn("size-4.5 shrink-0", STATUS_TEXT.pass)}
              aria-hidden="true"
            />
            {copy.allClear}
          </p>
        ) : (
          actionable.map((signal) => (
            <SignalRow key={signal.id} signal={signal} locale={locale} />
          ))
        )}

        {passed.length > 0 ? (
          <details className="group/passed">
            <summary
              className={cn(
                "flex cursor-pointer list-none items-center gap-2 bg-muted/40 px-4 py-3.5 text-sm font-medium transition-colors hover:bg-muted sm:px-5 [&::-webkit-details-marker]:hidden",
                focusRing,
                "focus-visible:-outline-offset-2",
              )}
            >
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open/passed:rotate-90"
                aria-hidden="true"
              />
              {copy.passedToggle(passed.length)}
            </summary>
            <div className="divide-y divide-border border-t border-border">
              {passed.map((signal) => (
                <SignalRow key={signal.id} signal={signal} locale={locale} />
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </ReportCard>
  );
}
