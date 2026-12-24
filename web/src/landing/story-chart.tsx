import { useId, useState, type PointerEvent, type ReactNode } from "react";
import { sampleDays, type SampleDay } from "./sample-site";

const WIDTH = 640;
const HEIGHT = 200;

const x = (day: number, last: number) => (day / last) * WIDTH;

/** Clicks per day, with a readout under the pointer and an optional date marker. */
export function StoryChart({
  last,
  max,
  value,
  highlightFrom,
  marker,
  label,
  formatDay,
  children,
}: {
  last: number;
  max: number;
  value: (day: SampleDay) => number;
  /** Paint the days from here on as the problem. */
  highlightFrom?: number;
  /** Day of the change; everything after it is drawn in the brand colour. */
  marker?: number;
  label: string;
  formatDay: (day: number, clicks: number) => string;
  children?: ReactNode;
}) {
  const id = useId();
  const y = (clicks: number) => HEIGHT - (clicks / max) * HEIGHT;
  const [day, setDay] = useState<number | null>(null);
  const points = sampleDays
    .slice(0, last + 1)
    .map((d, i) => `${x(i, last).toFixed(1)},${y(value(d)).toFixed(1)}`)
    .join("L");
  const line = `M${points}`;
  const area = `M0,${HEIGHT}L${points}L${WIDTH},${HEIGHT}Z`;

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = (event.clientX - box.left) / box.width;
    setDay(Math.round(Math.min(1, Math.max(0, at)) * last));
  };
  const tone =
    marker === undefined
      ? { old: "text-brand", new: "text-bad" }
      : { old: "text-ink-3", new: "text-brand" };
  const split = marker ?? highlightFrom;
  const splitX = split === undefined ? WIDTH : x(split, last);

  return (
    <div
      className="relative h-full min-h-36 touch-pan-y"
      onPointerMove={onMove}
      onPointerLeave={() => setDay(null)}
    >
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="land-draw absolute inset-0 size-full overflow-visible"
        role="img"
        aria-label={label}
      >
        <defs>
          {(["old", "new"] as const).map((part) => (
            <linearGradient
              key={part}
              id={`${id}-fill-${part}`}
              x1="0"
              x2="0"
              y1="0"
              y2="1"
              className={tone[part]}
            >
              <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0.02" />
            </linearGradient>
          ))}
          <clipPath id={`${id}-old`}>
            <rect x="0" y="-10" width={splitX} height={HEIGHT + 20} />
          </clipPath>
          <clipPath id={`${id}-new`}>
            <rect
              x={splitX}
              y="-10"
              width={WIDTH - splitX + 4}
              height={HEIGHT + 20}
            />
          </clipPath>
        </defs>
        {[0, max / 3, (max / 3) * 2, max].map((tick) => (
          <line
            key={tick}
            x1="0"
            x2={WIDTH}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-line"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <g clipPath={`url(#${id}-old)`} className={tone.old}>
          <path d={area} fill={`url(#${id}-fill-old)`} />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </g>
        <g clipPath={`url(#${id}-new)`} className={tone.new}>
          <path d={area} fill={`url(#${id}-fill-new)`} />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      </svg>
      {day === null ? null : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-px bg-ink/30"
          style={{ left: `${(day / last) * 100}%` }}
        >
          <span
            className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-ink"
            style={{ top: `${(y(value(sampleDays[day])) / HEIGHT) * 100}%` }}
          />
          <span
            className={`absolute -top-2 rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-white tabular-nums ${day > last / 2 ? "right-2" : "left-2"}`}
          >
            {formatDay(day, value(sampleDays[day]))}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
