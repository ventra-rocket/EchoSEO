import type { ReactNode } from "react";
import { cn } from "@/client/ui/lib/utils";

/** Part of a whole as a ring, with the figure inside. */
export function ScoreRing({
  value,
  max = 100,
  label,
  children,
  size = 56,
}: {
  value: number;
  max?: number;
  /** What a screen reader says instead of the drawing. */
  label: string;
  /** The text in the middle. */
  children: ReactNode;
  size?: number;
}) {
  const stroke = Math.max(4, size / 13);
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const share = max > 0 ? value / max : 0;
  const tone =
    share >= 0.8
      ? "stroke-emerald-500"
      : share >= 0.5
        ? "stroke-amber-500"
        : "stroke-red-500";
  return (
    <span
      role="img"
      aria-label={label}
      className="relative inline-grid flex-none place-items-center"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-foreground/9"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - share)}
          className={cn(
            tone,
            share === 0 && "opacity-0",
            "transition-[stroke-dashoffset] duration-(--su-dur-slow) ease-(--su-ease-inout) motion-reduce:transition-none",
          )}
        />
      </svg>
      <span
        aria-hidden
        className="relative text-[13px] font-medium tabular-nums"
      >
        {children}
      </span>
    </span>
  );
}
