import { Clock, FileSearch } from "lucide-react";
import type { Locale } from "@/client/i18n/config";
import { CHECK_RESULT_COPY } from "./check-result-copy";

/**
 * What the Deep tier offers. Shared by the request form and the paused notice so
 * the two can never drift into promising different things.
 */
export function DeepTierPitch({
  metricCount,
  as: Heading = "h2",
  locale,
  paused = false,
}: {
  metricCount: number;
  as?: "h2" | "h3";
  locale: Locale;
  paused?: boolean;
}) {
  const copy = CHECK_RESULT_COPY[locale].deepPitch;
  const Icon = paused ? Clock : FileSearch;

  return (
    <div>
      <span
        className="grid size-9 place-items-center rounded-xl bg-primary/12 text-primary"
        aria-hidden="true"
      >
        <Icon className="size-4.5" />
      </span>
      <Heading className="mt-3 text-[15px] font-semibold tracking-tight">
        {copy.unlockTitle}
      </Heading>
      <p className="mt-1 text-[13px] leading-relaxed text-pretty text-muted-foreground">
        {copy.unlockBody(metricCount)}
      </p>
    </div>
  );
}

/**
 * Stands in for the request form while the Deep tier is switched off.
 *
 * It keeps the pitch but asks for nothing: making someone hand over an email, a
 * consent tick, and a solved CAPTCHA before telling them the feature is paused
 * spends their effort on a request that was never going to run.
 */
export function DeepTierPausedNotice({
  metricCount,
  as,
  locale,
}: {
  metricCount: number;
  as?: "h2" | "h3";
  locale: Locale;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="p-4 sm:p-5">
        <DeepTierPitch
          metricCount={metricCount}
          as={as}
          locale={locale}
          paused
        />
      </div>
      <p className="border-t border-border bg-muted/40 px-4 py-3 text-[13px] text-muted-foreground sm:px-5">
        {CHECK_RESULT_COPY[locale].deepPitch.pausedNotice}
      </p>
    </div>
  );
}
