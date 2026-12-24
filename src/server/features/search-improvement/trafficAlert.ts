import { sort } from "remeda";
import { addDays, daysBetween } from "@/shared/utc-date";

const WEEK = 7;
const BASELINE_WEEKS = 4;
/** Days read before the end date: the week itself and the weeks before it. */
export const TRAFFIC_ALERT_DAYS = WEEK * (1 + BASELINE_WEEKS);
/** Google can be a few days later than usual. A longer gap is a real silence. */
const MAX_EXTRA_LAG_DAYS = 3;
const MIN_BASELINE_CLICKS = 20;
const DROP_TO_SHARE = 0.7;
const NOISE_FACTOR = 3;

export type TrafficDrop = {
  startDate: string;
  endDate: string;
  clicks: number;
  /** Median weekly clicks of the four weeks before. */
  usualClicks: number;
};

/**
 * Whether the last full week of clicks is clearly below the four weeks before.
 * All three must hold: at least 30% under the usual week, further below it than
 * chance scatters, and lower than every one of the four weeks, so a site whose
 * traffic always swings does not alert each time.
 */
export function detectTrafficDrop(
  days: { date: string; clicks: number }[],
  endDate: string,
): TrafficDrop | null {
  if (days.length === 0) return null;
  const clicksOn = new Map(days.map((day) => [day.date, day.clicks]));
  const dates = sort([...clicksOn.keys()], (a, b) => (a < b ? -1 : 1));
  const latest = dates[dates.length - 1];
  const lag = daysBetween(latest, endDate);
  const end = lag > 0 && lag <= MAX_EXTRA_LAG_DAYS ? latest : endDate;

  // A site younger than the baseline has no usual week yet.
  if (dates[0] > addDays(end, -(TRAFFIC_ALERT_DAYS - WEEK))) return null;

  const weekClicks = (weeksAgo: number) => {
    let sum = 0;
    for (let day = 0; day < WEEK; day++) {
      sum += clicksOn.get(addDays(end, -(weeksAgo * WEEK + day))) ?? 0;
    }
    return sum;
  };
  const clicks = weekClicks(0);
  const earlier = Array.from({ length: BASELINE_WEEKS }, (_, index) =>
    weekClicks(index + 1),
  );
  const lowest = Math.min(...earlier);
  const highest = Math.max(...earlier);
  const total = earlier.reduce((sum, week) => sum + week, 0);
  const usualClicks = (total - lowest - highest) / (BASELINE_WEEKS - 2);

  const dropped =
    usualClicks >= MIN_BASELINE_CLICKS &&
    clicks <= usualClicks * DROP_TO_SHARE &&
    usualClicks - clicks >= NOISE_FACTOR * Math.sqrt(usualClicks) &&
    clicks < lowest;
  return dropped
    ? {
        startDate: addDays(end, -(WEEK - 1)),
        endDate: end,
        clicks,
        usualClicks,
      }
    : null;
}
