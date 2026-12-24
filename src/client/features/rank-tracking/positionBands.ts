import type { MessageId } from "@/client/i18n/messages";

const mix = (color: string, share: number) =>
  `color-mix(in oklab, var(--color-${color}) ${share}%, var(--color-card))`;

/**
 * The position groups of the distribution chart and the history table, best
 * first: one hue that fades as positions get worse. A check without a reliable
 * position is missing data, not a ranking, so it carries the marker's colour.
 */
export const POSITION_BANDS = [
  {
    key: "top3",
    messageId: "rank.charts.band.top3",
    color: "var(--color-primary)",
  },
  {
    key: "top4to10",
    messageId: "rank.charts.band.top4to10",
    color: mix("primary", 55),
  },
  {
    key: "top11to20",
    messageId: "rank.charts.band.top11to20",
    color: mix("primary", 30),
  },
  {
    key: "notRanking",
    messageId: "rank.charts.band.notRanking",
    color: mix("foreground", 14),
  },
  {
    key: "noReliableData",
    messageId: "rank.charts.band.noReliableData",
    color: mix("warning", 50),
  },
] as const satisfies readonly {
  key: string;
  messageId: MessageId;
  color: string;
}[];
