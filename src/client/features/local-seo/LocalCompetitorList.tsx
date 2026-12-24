import { Store } from "lucide-react";
import { FormattedMessage, FormattedNumber, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Empty } from "@/client/ui/empty";
import type { LocalCompetitor } from "@/server/features/local-seo/localRankAggregation";

export function LocalCompetitorList({
  competitors,
  pointsSearched,
  className,
}: {
  className?: string;
  competitors: LocalCompetitor[];
  /** Points whose search came back, the most any competitor can appear at. */
  pointsSearched: number;
}) {
  const intl = useIntl();
  return (
    <Section
      flush
      className={className}
      title={intl.formatMessage({ id: "localSeo.competitors.heading" })}
    >
      {competitors.length === 0 ? (
        <Empty
          size="sm"
          icon={<Store />}
          title={intl.formatMessage({ id: "localSeo.competitors.empty" })}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="table [&_:is(td,th):first-child]:pl-5 [&_:is(td,th):last-child]:pr-5">
            <thead>
              <tr>
                <th>
                  <FormattedMessage id="localSeo.competitors.business" />
                </th>
                <th className="text-right">
                  <FormattedMessage id="localSeo.competitors.points" />
                </th>
                <th className="text-right">
                  <FormattedMessage id="localSeo.competitors.top3" />
                </th>
                <th className="text-right">
                  <FormattedMessage id="localSeo.competitors.averageRank" />
                </th>
                <th className="text-right">
                  <FormattedMessage id="localSeo.competitors.rating" />
                </th>
              </tr>
            </thead>
            <tbody>
              {competitors.map((competitor) => (
                <tr
                  key={`${competitor.cid ?? competitor.title}-${competitor.domain ?? ""}`}
                >
                  <td className="max-w-60 min-w-40">
                    <div
                      className="truncate font-medium"
                      title={competitor.title}
                    >
                      {competitor.title}
                    </div>
                    {competitor.domain && (
                      <div className="truncate text-xs text-muted-foreground">
                        {competitor.domain}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-2.5 tabular-nums">
                      <span
                        aria-hidden
                        className="h-1.5 w-14 overflow-hidden rounded-full bg-muted max-sm:hidden"
                      >
                        <span
                          className="block h-full rounded-full bg-foreground/35"
                          style={{
                            width: `${(competitor.appearances / Math.max(pointsSearched, 1)) * 100}%`,
                          }}
                        />
                      </span>
                      <span className="min-w-5 text-right">
                        {competitor.appearances}
                      </span>
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{competitor.top3}</td>
                  <td className="text-right tabular-nums">
                    <FormattedNumber value={competitor.averageRank} />
                  </td>
                  <td className="text-right whitespace-nowrap text-muted-foreground tabular-nums">
                    {competitor.rating == null ? (
                      "–"
                    ) : (
                      <FormattedMessage
                        id="localSeo.competitors.ratingValue"
                        values={{
                          rating: competitor.rating,
                          reviews: competitor.reviews ?? 0,
                        }}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
