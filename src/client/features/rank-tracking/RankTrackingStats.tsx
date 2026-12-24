import { useMemo } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useIntl } from "react-intl";
import { StatStrip } from "@/client/components/StatStrip";
import { Skeleton } from "@/client/ui/skeleton";
import type {
  ComparePeriod,
  RankTrackingRow,
} from "@/types/schemas/rank-tracking";
import { computeScorecards } from "./rankTrackingScorecards";

/** Where the tracked keywords stand on one device, against the comparison. */
export function RankTrackingStats({
  rows,
  device,
  comparePeriod,
}: {
  /** Undefined while the results load. */
  rows: RankTrackingRow[] | undefined;
  device: "desktop" | "mobile";
  comparePeriod: ComparePeriod;
}) {
  const intl = useIntl();
  const cards = useMemo(
    () => (rows ? computeScorecards(rows, device) : null),
    [rows, device],
  );
  const comparedTo = intl.formatMessage({
    id: `rank.config.detail.comparePeriod.${comparePeriod}`,
  });
  const loading = <Skeleton className="my-1 h-7 w-16" />;
  const total = rows?.length ?? 0;

  /** No badge for a change that rounds to nothing. */
  const deltaOf = (change: number | null | undefined) => {
    if (change == null || Math.abs(change) < 0.05) return null;
    return {
      text: intl.formatNumber(change, {
        signDisplay: "always",
        maximumFractionDigits: 1,
      }),
      improved: change > 0,
      title: comparedTo,
    };
  };
  const shareOfKeywords = (count: number) =>
    intl.formatMessage(
      { id: "rank.charts.stats.shareOfKeywords" },
      {
        share: intl.formatNumber(total > 0 ? count / total : 0, {
          style: "percent",
        }),
      },
    );

  return (
    <StatStrip
      label={intl.formatMessage({ id: "rank.charts.stats.label" })}
      stats={[
        {
          label: intl.formatMessage({ id: "rank.charts.stats.visibility" }),
          value: !cards
            ? loading
            : cards.visibility === null
              ? "–"
              : intl.formatNumber(cards.visibility / 100, {
                  style: "percent",
                  maximumFractionDigits: 1,
                }),
          delta: deltaOf(cards?.visibilityDelta),
          detail: intl.formatMessage({
            id: "rank.charts.stats.visibilityDetail",
          }),
        },
        {
          label: intl.formatMessage({ id: "rank.charts.stats.ranking" }),
          value: cards ? intl.formatNumber(cards.ranking) : loading,
          delta: deltaOf(cards?.rankingDelta),
          detail: intl.formatMessage(
            { id: "rank.charts.stats.ofKeywords" },
            { total },
          ),
        },
        {
          label: intl.formatMessage({ id: "rank.charts.stats.top3" }),
          value: cards ? intl.formatNumber(cards.top3) : loading,
          detail: shareOfKeywords(cards?.top3 ?? 0),
        },
        {
          label: intl.formatMessage({ id: "rank.charts.stats.top10" }),
          value: cards ? intl.formatNumber(cards.top10) : loading,
          detail: shareOfKeywords(cards?.top10 ?? 0),
        },
        {
          label: intl.formatMessage({ id: "rank.charts.stats.moved" }),
          value: cards ? (
            <span className="inline-flex items-center gap-4 [&_svg]:size-4.5">
              <span className="inline-flex items-center gap-1">
                <ArrowUp
                  className="text-emerald-600 dark:text-emerald-400"
                  aria-hidden
                />
                {intl.formatNumber(cards.improved)}
              </span>
              <span className="inline-flex items-center gap-1">
                <ArrowDown
                  className="text-red-600 dark:text-red-400"
                  aria-hidden
                />
                {intl.formatNumber(cards.declined)}
              </span>
            </span>
          ) : (
            loading
          ),
          detail: comparedTo,
        },
      ]}
    />
  );
}
