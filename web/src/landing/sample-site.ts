/**
 * A made-up shop over 84 days: one page loses its ranking and gets it back after
 * a fix, while the rest of the site has a slow week. Totals match the copy.
 */
export type SampleDay = {
  /** Clicks to the page being fixed. */
  page: number;
  /** Clicks to every other page. */
  rest: number;
  /** The page's average position. */
  position: number;
};

export const DAYS = 84;
/** The last day the first step shows: one week into the drop. */
export const DROP_END = 41;
/** Where the change date starts before the visitor drags it. */
export const FIX_DAY = 56;

const DROP_START = 33;

const ramp = (day: number, from: number, length: number) =>
  Math.min(1, Math.max(0, (day - from) / length));

export const sampleDays: SampleDay[] = Array.from(
  { length: DAYS },
  (_, day) => {
    const dropped = ramp(day, DROP_START, 3);
    const recovered = ramp(day, 59, 8);
    const slowWeek = dropped - ramp(day, 42, 3);
    const weekend = day % 7 >= 5 ? 0.74 : 1;
    // Fixed wobble, so the server and the browser draw the same line.
    const wobble =
      1 + Math.sin(day * 2.17) * 0.05 + Math.sin(day * 0.83) * 0.035;
    return {
      page: Math.round(
        68 * (1 - dropped * 0.5 + recovered * 0.68) * weekend * wobble,
      ),
      rest: Math.round(58 * (1 - slowWeek * 0.33) * weekend * wobble),
      position:
        4.2 + dropped * 4.9 - recovered * 5.4 + Math.sin(day * 1.3) * 0.2,
    };
  },
);

export function weekly(days: SampleDay[], key: "page" | "rest"): number {
  const total = days.reduce((sum, day) => sum + day[key], 0);
  return Math.round((total / days.length) * 7);
}

export function averagePosition(days: SampleDay[]): number {
  return days.reduce((total, day) => total + day.position, 0) / days.length;
}
