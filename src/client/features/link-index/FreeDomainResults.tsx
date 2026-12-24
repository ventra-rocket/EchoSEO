import { Link } from "@tanstack/react-router";
import {
  ChevronRight,
  Gauge,
  Globe,
  Link2,
  SearchX,
  Trophy,
} from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { StatStrip } from "@/client/components/StatStrip";
import {
  FLUSH_TABLE_CLASS,
  TABLE_LINK_CLASS,
} from "@/client/features/domain/components/tableStyles";
import { AuthorityMeter } from "@/client/features/link-index/AuthorityMeter";
import { LinkIndexSource } from "@/client/features/link-index/LinkIndexStates";
import {
  countryBuckets,
  worldBucket,
} from "@/client/features/link-index/popularityText";
import { Badge } from "@/client/ui/badge";
import { Empty } from "@/client/ui/empty";
import { cn } from "@/client/ui/lib/utils";
import type {
  DomainComparison,
  LinkLookup,
  LinkProfile,
} from "@/shared/link-profile";

/** Per domain: a few beside each other in the table, more on its own card. */
const TABLE_COUNTRIES = 4;
const LISTED_COUNTRIES = 10;
const MAX_TOP_DOMAINS = 10;
const NO_DATA = "\u2014";

export function FreeDomainResults({
  projectId,
  comparison,
}: {
  projectId: string;
  comparison: DomainComparison;
}) {
  const profiles = comparison.domains.flatMap((lookup) =>
    lookup.state === "found" ? [lookup.profile] : [],
  );
  const single = comparison.domains.length === 1;
  const withLinks = profiles.filter((profile) => profile.referrers.length > 0);

  return (
    <>
      {single ? (
        <SingleDomain lookup={comparison.domains[0]} />
      ) : (
        <ComparisonTable lookups={comparison.domains} />
      )}
      {withLinks.length > 0 ? (
        <div
          className={cn(
            "grid items-start gap-6 md:grid-cols-2",
            withLinks.length % 3 === 0 && "lg:grid-cols-3",
          )}
        >
          {withLinks.map((profile) => (
            <TopLinkingDomains
              key={profile.domain}
              projectId={projectId}
              profile={profile}
            />
          ))}
          {single
            ? profiles.map((profile) => (
                <CountryList key={profile.domain} profile={profile} />
              ))
            : null}
        </div>
      ) : null}
      <LinkIndexSource index={comparison.index}>
        <p>
          <FormattedMessage id="linkIndex.popularity.note" />
        </p>
      </LinkIndexSource>
    </>
  );
}

function SingleDomain({ lookup }: { lookup: LinkLookup }) {
  const intl = useIntl();
  if (lookup.state === "not_found") {
    return (
      <Empty
        bordered
        icon={<SearchX />}
        title={lookup.domain}
        description={intl.formatMessage({ id: "linkIndex.domain.notFound" })}
      />
    );
  }
  const { profile } = lookup;
  const world = worldBucket(profile.popularity);
  return (
    <StatStrip
      label={profile.domain}
      stats={[
        {
          icon: <Gauge className="shrink-0" />,
          label: intl.formatMessage({ id: "linkIndex.authority" }),
          value: <OutOfHundred value={profile.authority} />,
        },
        {
          icon: <Link2 className="shrink-0" />,
          label: intl.formatMessage({ id: "linkIndex.linkingDomains" }),
          value: intl.formatNumber(profile.linkingDomains),
        },
        {
          icon: <Trophy className="shrink-0" />,
          label: intl.formatMessage({ id: "linkIndex.rank" }),
          value: `#${intl.formatNumber(profile.rank)}`,
        },
        {
          icon: <Globe className="shrink-0" />,
          label: intl.formatMessage({ id: "linkIndex.popularity.world" }),
          value:
            world === null ? (
              NO_DATA
            ) : (
              <FormattedMessage
                id="linkIndex.popularity.top"
                values={{ bucket: world }}
              />
            ),
        },
      ]}
    />
  );
}

export function OutOfHundred({ value }: { value: number }) {
  const intl = useIntl();
  return (
    <>
      {intl.formatNumber(value)}
      <span className="text-base font-normal tracking-normal text-muted-foreground">
        /100
      </span>
    </>
  );
}

function ComparisonTable({ lookups }: { lookups: LinkLookup[] }) {
  const intl = useIntl();
  return (
    <Section
      flush
      title={intl.formatMessage({ id: "linkIndex.domain.compareTitle" })}
    >
      <div className="overflow-x-auto">
        <table className={FLUSH_TABLE_CLASS}>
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
              <th className="pl-8">
                <FormattedMessage id="linkIndex.popularity.world" />
              </th>
              <th>
                <FormattedMessage id="linkIndex.popularity.countries" />
              </th>
            </tr>
          </thead>
          <tbody>
            {lookups.map((lookup) => (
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
    </Section>
  );
}

function DomainRow({ lookup }: { lookup: LinkLookup }) {
  const intl = useIntl();
  if (lookup.state === "not_found") {
    return (
      <tr>
        <td className="py-3.5 font-medium">{lookup.domain}</td>
        <td colSpan={5} className="text-muted-foreground">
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
      <td className="py-3.5 font-medium">{profile.domain}</td>
      <td className="text-right">
        <AuthorityMeter value={profile.authority} />
      </td>
      <td className="text-right tabular-nums">
        {intl.formatNumber(profile.linkingDomains)}
      </td>
      <td className="text-right tabular-nums">
        #{intl.formatNumber(profile.rank)}
      </td>
      <td className="pl-8 whitespace-nowrap">
        {world === null ? (
          NO_DATA
        ) : (
          <Badge>
            <FormattedMessage
              id="linkIndex.popularity.top"
              values={{ bucket: world }}
            />
          </Badge>
        )}
      </td>
      <td>
        {countries.length === 0 ? (
          NO_DATA
        ) : (
          <ul className="grid min-w-96 grid-cols-2 gap-x-6 gap-y-0.5 text-[13px]">
            {countries.slice(0, TABLE_COUNTRIES).map((country) => (
              <li key={country.name} className="whitespace-nowrap">
                <FormattedMessage
                  id="linkIndex.popularity.topIn"
                  values={{ bucket: country.bucket, country: country.name }}
                />
              </li>
            ))}
            {countries.length > TABLE_COUNTRIES ? (
              <li className="text-muted-foreground">
                <FormattedMessage
                  id="linkIndex.popularity.more"
                  values={{ count: countries.length - TABLE_COUNTRIES }}
                />
              </li>
            ) : null}
          </ul>
        )}
      </td>
    </tr>
  );
}

function CountryList({ profile }: { profile: LinkProfile }) {
  const intl = useIntl();
  const countries = countryBuckets(intl, profile.popularity);
  if (countries.length === 0) return null;
  return (
    <Section
      flush
      title={intl.formatMessage({ id: "linkIndex.popularity.countries" })}
    >
      <ol className="divide-y divide-border text-sm">
        {countries.slice(0, LISTED_COUNTRIES).map((country) => (
          <li
            key={country.name}
            className="flex items-center justify-between gap-3 px-5 py-2.5"
          >
            <span className="min-w-0 truncate">{country.name}</span>
            <Badge>
              <FormattedMessage
                id="linkIndex.popularity.top"
                values={{ bucket: country.bucket }}
              />
            </Badge>
          </li>
        ))}
        {countries.length > LISTED_COUNTRIES ? (
          <li className="px-5 py-2.5 text-[13px] text-muted-foreground">
            <FormattedMessage
              id="linkIndex.popularity.more"
              values={{ count: countries.length - LISTED_COUNTRIES }}
            />
          </li>
        ) : null}
      </ol>
    </Section>
  );
}

function TopLinkingDomains({
  projectId,
  profile,
}: {
  projectId: string;
  profile: LinkProfile;
}) {
  return (
    <Section
      flush
      title={
        <FormattedMessage
          id="linkIndex.domain.topLinks"
          values={{ domain: profile.domain }}
        />
      }
    >
      <ol className="divide-y divide-border text-sm">
        {profile.referrers.slice(0, MAX_TOP_DOMAINS).map((referrer) => (
          <li
            key={referrer.domain}
            className="flex items-center justify-between gap-3 px-5 py-2.5"
          >
            <a
              href={`https://${referrer.domain}`}
              target="_blank"
              rel="noreferrer nofollow"
              className={TABLE_LINK_CLASS}
            >
              <span className="truncate">{referrer.domain}</span>
            </a>
            <AuthorityMeter value={referrer.authority} />
          </li>
        ))}
      </ol>
      <Link
        to="/p/$projectId/backlinks"
        params={{ projectId }}
        search={{ linkView: "free", target: profile.domain }}
        className="group flex items-center justify-between gap-3 border-t border-border px-5 py-3 text-[13px] font-medium text-primary outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <FormattedMessage id="linkIndex.domain.allLinks" />
        <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </Link>
    </Section>
  );
}
