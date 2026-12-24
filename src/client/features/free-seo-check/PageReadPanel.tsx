import type { LiteReport } from "@/server/services/seo-check/types";
import type { Locale } from "@/client/i18n/config";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { buildPageReadRows } from "./page-read-rows";
import { formatMeasurement } from "./format-measurement";
import { ReportCard } from "./ReportCard";

/**
 * The values actually found on the scanned page, with their measured lengths.
 *
 * Every LiteReport has carried `pageSummary` since the checker shipped and
 * nothing rendered it, so the report asserted verdicts about a page it never
 * showed. Meanwhile the sample card on the landing advertises exactly this —
 * "54 chars", "38 chars — too short" — which made the sample promise more than
 * a real result delivered. This closes that gap with data already in hand: no
 * schema change, no migration, nothing new to persist.
 *
 * The content is a raw excerpt of someone else's page and is untrusted. JSX
 * escapes it on render; it must never reach a raw-HTML sink.
 */
export function PageReadPanel({
  pageSummary,
  as,
  locale,
}: {
  pageSummary: LiteReport["pageSummary"];
  as?: "h2" | "h3";
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale].pageRead;
  const rows = buildPageReadRows(pageSummary, copy);

  return (
    <ReportCard title={copy.heading} as={as}>
      <dl className="divide-y divide-border">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid gap-x-4 gap-y-0.5 px-4 py-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)] sm:px-5"
          >
            <dt className="text-[13px] text-muted-foreground sm:leading-5">
              {row.label}
            </dt>
            <dd className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4">
              {row.value ? (
                // Wrapped rather than truncated: the length is the finding, so
                // hiding the tail would hide what the verdict is about.
                <span className="min-w-0 break-words">{row.value}</span>
              ) : (
                <span className="text-muted-foreground">{copy.missing}</span>
              )}
              {row.measurement ? (
                <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                  {formatMeasurement(row.measurement, locale)}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </ReportCard>
  );
}
