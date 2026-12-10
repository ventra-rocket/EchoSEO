import { FormattedMessage, FormattedNumber } from "react-intl";
import type { LocalCompetitor } from "@/server/features/local-seo/localRankAggregation";

export function LocalCompetitorList({
  competitors,
}: {
  competitors: LocalCompetitor[];
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">
        <FormattedMessage id="localSeo.competitors.heading" />
      </h3>
      {competitors.length === 0 ? (
        <p className="text-sm text-base-content/60">
          <FormattedMessage id="localSeo.competitors.empty" />
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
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
                  <td className="max-w-xs">
                    <div className="truncate font-medium">
                      {competitor.title}
                    </div>
                    {competitor.domain && (
                      <div className="truncate text-xs text-base-content/50">
                        {competitor.domain}
                      </div>
                    )}
                  </td>
                  <td className="text-right">{competitor.appearances}</td>
                  <td className="text-right">{competitor.top3}</td>
                  <td className="text-right">
                    <FormattedNumber value={competitor.averageRank} />
                  </td>
                  <td className="text-right text-xs">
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
    </section>
  );
}
