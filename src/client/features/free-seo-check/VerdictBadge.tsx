import type { ReactNode } from "react";
import type { SignalStatus } from "@/server/services/seo-check/types";
import type { Locale } from "@/client/i18n/config";
import { cn } from "@/client/ui/lib/utils";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { STATUS_BADGE } from "./score-presentation";

/** The kit's soft badge look, without the kit's `Badge` itself: that one reads
 * the app's message catalog, which the public pages do not load. */
export function ReportBadge({
  className,
  children,
  ...rest
}: {
  className: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5.5 flex-none items-center rounded-md px-1.5 text-xs font-medium whitespace-nowrap tabular-nums",
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}

/** The shape of a result before any of it is read. */
export function VerdictCounts({
  counts,
  locale,
}: {
  counts: Record<SignalStatus, number>;
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale].triage;
  return (
    <>
      {counts.fail > 0 ? (
        <ReportBadge className={STATUS_BADGE.fail}>
          {copy.failing(counts.fail)}
        </ReportBadge>
      ) : null}
      {counts.warn > 0 ? (
        <ReportBadge className={STATUS_BADGE.warn}>
          {copy.warnings(counts.warn)}
        </ReportBadge>
      ) : null}
      <ReportBadge className={STATUS_BADGE.pass}>
        {copy.passed(counts.pass)}
      </ReportBadge>
    </>
  );
}
