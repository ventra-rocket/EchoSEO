import { Link } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import { LinkIndexSource } from "@/client/features/link-index/LinkIndexStates";
import {
  countryBuckets,
  worldBucket,
} from "@/client/features/link-index/popularityText";
import type { DomainComparison, LinkLookup } from "@/shared/link-profile";

const MAX_COUNTRIES = 4;
const MAX_TOP_DOMAINS = 10;
const NO_DATA = "\u2014";

export function FreeDomainResults({
  projectId,
  comparison,
}: {
  projectId: string;
  comparison: DomainComparison;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-lg border border-base-300">
        <table className="table">
          <thead>
            <tr>
              <th>
                <FormattedMessage id="linkIndex.column.domain" />
              </th>
              <th className="text-right">
                <FormattedMessage id="linkIndex.authority" />
              </th>
              <th className="text-right">
                <FormattedMessage id="linkIndex.linkingDomains" />
              </th>
              <th className="text-right">
                <FormattedMessage id="linkIndex.rank" />
              </th>
              <th>
                <FormattedMessage id="linkIndex.popularity.world" />
              </th>
              <th>
                <FormattedMessage id="linkIndex.popularity.countries" />
              </th>
            </tr>
          </thead>
          <tbody>
            {comparison.domains.map((lookup) => (
              <DomainRow
                key={
                  lookup.state === "found"
                    ? lookup.profile.domain
                    : lookup.domain
                }
                lookup={lookup}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-base-content/70">
        <FormattedMessage id="linkIndex.popularity.note" />
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {comparison.domains.map((lookup) =>
          lookup.state === "found" && lookup.profile.referrers.length > 0 ? (
            <TopLinkingDomains
              key={lookup.profile.domain}
              projectId={projectId}
              profile={lookup.profile}
            />
          ) : null,
        )}
      </div>
      <LinkIndexSource index={comparison.index} />
    </div>
  );
}

function DomainRow({ lookup }: { lookup: LinkLookup }) {
  const intl = useIntl();
  if (lookup.state === "not_found") {
    return (
      <tr>
        <td className="font-medium">{lookup.domain}</td>
        <td colSpan={5} className="text-sm text-base-content/70">
          <FormattedMessage id="linkIndex.domain.notFound" />
        </td>
      </tr>
    );
  }
  const { profile } = lookup;
  const world = worldBucket(profile.popularity);
  const countries = countryBuckets(intl, profile.popularity);
  return (
    <tr>
      <td className="font-medium">{profile.domain}</td>
      <td className="text-right tabular-nums">
        {intl.formatNumber(profile.authority)}
      </td>
      <td className="text-right tabular-nums">
        {intl.formatNumber(profile.linkingDomains)}
      </td>
      <td className="text-right tabular-nums">
        #{intl.formatNumber(profile.rank)}
      </td>
      <td className="whitespace-nowrap">
        {world === null ? (
          NO_DATA
        ) : (
          <FormattedMessage
            id="linkIndex.popularity.top"
            values={{ bucket: world }}
          />
        )}
      </td>
      <td>
        {countries.length === 0 ? (
          NO_DATA
        ) : (
          <ul className="min-w-44 text-sm">
            {countries.slice(0, MAX_COUNTRIES).map((country) => (
              <li key={country.name}>
                <FormattedMessage
                  id="linkIndex.popularity.topIn"
                  values={{ bucket: country.bucket, country: country.name }}
                />
              </li>
            ))}
            {countries.length > MAX_COUNTRIES ? (
              <li className="text-base-content/60">
                <FormattedMessage
                  id="linkIndex.popularity.more"
                  values={{ count: countries.length - MAX_COUNTRIES }}
                />
              </li>
            ) : null}
          </ul>
        )}
      </td>
    </tr>
  );
}

function TopLinkingDomains({
  projectId,
  profile,
}: {
  projectId: string;
  profile: Extract<LinkLookup, { state: "found" }>["profile"];
}) {
  const intl = useIntl();
  return (
    <section className="rounded-lg border border-base-300 p-4">
      <h2 className="font-semibold">
        <FormattedMessage
          id="linkIndex.domain.topLinks"
          values={{ domain: profile.domain }}
        />
      </h2>
      <ol className="mt-2 divide-y divide-base-300 text-sm">
        {profile.referrers.slice(0, MAX_TOP_DOMAINS).map((referrer) => (
          <li
            key={referrer.domain}
            className="flex justify-between gap-3 py-1.5"
          >
            <span className="break-all">{referrer.domain}</span>
            <span className="tabular-nums text-base-content/70">
              {intl.formatNumber(referrer.authority)}
            </span>
          </li>
        ))}
      </ol>
      <Link
        to="/p/$projectId/backlinks"
        params={{ projectId }}
        search={{ linkView: "free", target: profile.domain }}
        className="link link-primary mt-3 inline-block text-sm"
      >
        <FormattedMessage id="linkIndex.domain.allLinks" />
      </Link>
    </section>
  );
}
