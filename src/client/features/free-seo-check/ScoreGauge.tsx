import type { Locale } from "@/client/i18n/config";
import { cn } from "@/client/ui/lib/utils";
import { useCountUp } from "./use-count-up";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { BAND_STROKE, scoreBand } from "./score-presentation";

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A 0-100 score as a ring. Not the app's `ScoreRing`: that one turns amber at
 * 50, while these reports call anything under 60 poor, in words, beside it.
 */
export function ScoreDial({
  score,
  shown = score,
  locale,
  className,
}: {
  score: number;
  /** The value drawn right now, while the ring fills. */
  shown?: number;
  locale: Locale;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative grid size-36 shrink-0 place-items-center",
        className,
      )}
    >
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="7"
          className="stroke-foreground/9"
        />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={
            CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, shown / 100)))
          }
          className={cn(
            BAND_STROKE[scoreBand(score)],
            shown <= 0 && "opacity-0",
          )}
        />
      </svg>
      <div className="relative flex flex-col items-center">
        <span className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">
          {Math.round(shown)}
        </span>
        <span className="mt-1.5 text-xs text-muted-foreground">
          {CHECK_RESULT_COPY[locale].gauge.outOf100}
        </span>
      </div>
    </div>
  );
}

/** The real report's dial: ring and number share one count-up, so they settle
 * together. */
export function ScoreGauge({
  score,
  locale,
}: {
  score: number;
  locale: Locale;
}) {
  return (
    <ScoreDial
      score={score}
      shown={useCountUp(score)}
      locale={locale}
      className="mx-auto"
    />
  );
}
