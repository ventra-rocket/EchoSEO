import type { Locale } from "@/client/i18n/config";
import type { GeoSection as GeoData } from "@/server/services/seo-check/deep-types";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { ReportCard } from "./ReportCard";
import { SignalRow } from "./SignalRow";

/**
 * The GEO / AI-search section of the Deep report.
 *
 * Kept visually distinct and led by a "directional" disclaimer: the score is
 * scored separately from the on-page number (deep.ts) so speculative AI signals
 * never dilute the main result, and the AI-crawler policy + llms.txt rows are
 * surfaced as neutral facts — reported, never moralized or scored.
 */
export function GeoSection({ geo, locale }: { geo: GeoData; locale: Locale }) {
  const copy = CHECK_RESULT_COPY[locale].geoSection;

  const policy = [
    {
      label: copy.googleExtendedLabel,
      value: geo.aiBots.googleExtended ? copy.botAllowed : copy.botBlocked,
    },
    {
      label: copy.gptbotLabel,
      value: geo.aiBots.gptbot ? copy.botAllowed : copy.botBlocked,
    },
    {
      label: copy.llmsTxtLabel,
      note: copy.llmsTxtNote,
      value: geo.llmsTxt ? copy.llmsTxtFound : copy.llmsTxtMissing,
    },
  ];

  return (
    <ReportCard
      title={copy.heading}
      description={copy.disclaimer}
      aside={
        <span className="text-[13px] text-muted-foreground">
          {copy.scoreLabel}{" "}
          <span className="ml-1 text-xl font-semibold tracking-tight text-foreground tabular-nums">
            {geo.score}
          </span>
        </span>
      }
    >
      <div className="divide-y divide-border">
        {geo.signals.map((signal) => (
          <SignalRow key={signal.id} signal={signal} locale={locale} />
        ))}
      </div>

      <div className="border-t border-border bg-muted/40 px-4 py-4 text-[13px] sm:px-5">
        <h3 className="font-medium">{copy.policyHeading}</h3>
        <ul className="mt-2 space-y-1.5 text-muted-foreground">
          {policy.map((row) => (
            <li key={row.label} className="flex justify-between gap-4">
              <span>
                {row.label}
                {row.note ? ` (${row.note})` : null}
              </span>
              <span className="shrink-0 text-foreground">{row.value}</span>
            </li>
          ))}
        </ul>
      </div>
    </ReportCard>
  );
}
