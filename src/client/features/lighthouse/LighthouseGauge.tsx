import { useIntl } from "react-intl";
import { cn } from "@/client/ui/lib/utils";

const SIZE = 64;
const STROKE = 5;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/**
 * One Lighthouse category score. It keeps Lighthouse's own bands (90 and 50),
 * which are stricter than the shared ScoreRing's, so the colour agrees with the
 * report the reader opens in Chrome.
 */
export function LighthouseGauge({
  label,
  score,
}: {
  label: string;
  score: number | null;
}) {
  const intl = useIntl();
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <span className="relative inline-grid size-16 place-items-center">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          aria-hidden
          className="absolute inset-0 -rotate-90"
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-foreground/9"
          />
          {score ? (
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={LENGTH}
              strokeDashoffset={LENGTH * (1 - score / 100)}
              className={cn(
                score >= 90
                  ? "stroke-emerald-500"
                  : score >= 50
                    ? "stroke-amber-500"
                    : "stroke-red-500",
              )}
            />
          ) : null}
        </svg>
        <span className="relative text-lg font-semibold tabular-nums">
          {score != null ? intl.formatNumber(score) : "-"}
        </span>
      </span>
      <span className="text-[13px] leading-tight text-muted-foreground">
        {label}
      </span>
    </div>
  );
}
