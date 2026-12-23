import { domainToASCII } from "node:url";
import {
  readLinkRecord,
  readManifests,
} from "@/server/features/link-index/linkIndexClient";
import { normalizeDomainInput } from "@/server/lib/domainUtils";
import {
  authorityScore,
  type LinkIndexManifest,
  type LinkRecord,
} from "@/shared/link-index-format";
import type {
  BacklinkReport,
  DomainComparison,
  LinkChanges,
  LinkIndexInfo,
  LinkLookup,
} from "@/shared/link-profile";

/** The registrable domain, as the graph names it: "https://Shop.A.vn/x" to a.vn. */
function toGraphDomain(input: string): string {
  return domainToASCII(normalizeDomainInput(input, false));
}

function periodOf(manifest: LinkIndexManifest): string {
  return manifest.edition.replace(/^cc-main-/, "");
}

function toInfo(manifest: LinkIndexManifest): LinkIndexInfo {
  return {
    period: periodOf(manifest),
    domainsInGraph: manifest.nodes,
    maxReferrers: manifest.maxReferrers,
  };
}

function toLookup(
  domain: string,
  record: LinkRecord | null,
  manifest: LinkIndexManifest,
): LinkLookup {
  if (!record) return { state: "not_found", domain };
  return {
    state: "found",
    profile: {
      domain,
      authority: authorityScore(record.rank, manifest.nodes),
      rank: record.rank,
      linkingDomains: record.total,
      popularity: record.popularity,
      referrers: record.referrers,
    },
  };
}

function missingFrom(
  list: LinkRecord["referrers"],
  other: LinkRecord["referrers"],
) {
  const known = new Set(other.map((referrer) => referrer.domain));
  return list.filter((referrer) => !known.has(referrer.domain));
}

/** Pure: what changed between two editions, only claimed when both are complete. */
function compareEditions(
  current: LinkRecord | null,
  previous: LinkRecord | null,
  previousManifest: LinkIndexManifest,
  maxReferrers: number,
): LinkChanges {
  const complete =
    (current?.total ?? 0) <= maxReferrers &&
    (previous?.total ?? 0) <= previousManifest.maxReferrers;
  const now = current?.referrers ?? [];
  const before = previous?.referrers ?? [];
  return {
    previousPeriod: periodOf(previousManifest),
    previousLinkingDomains: previous?.total ?? 0,
    gained: complete ? missingFrom(now, before) : null,
    lost: complete ? missingFrom(before, now) : null,
  };
}

async function getBacklinks(input: {
  domain: string;
  competitor?: string;
}): Promise<BacklinkReport> {
  const domain = toGraphDomain(input.domain);
  const competitor = input.competitor ? toGraphDomain(input.competitor) : null;
  const [manifest, previousManifest] = await readManifests();
  const [record, previous, competitorRecord] = await Promise.all([
    readLinkRecord(manifest, domain),
    // Losing the comparison must not lose the report.
    previousManifest
      ? readLinkRecord(previousManifest, domain).catch(() => undefined)
      : undefined,
    competitor ? readLinkRecord(manifest, competitor) : null,
  ]);

  return {
    index: toInfo(manifest),
    lookup: toLookup(domain, record, manifest),
    changes:
      previousManifest && previous !== undefined
        ? compareEditions(
            record,
            previous,
            previousManifest,
            manifest.maxReferrers,
          )
        : null,
    competitor: competitor
      ? {
          lookup: toLookup(competitor, competitorRecord, manifest),
          gap:
            (record?.total ?? 0) > manifest.maxReferrers
              ? null
              : missingFrom(
                  competitorRecord?.referrers ?? [],
                  record?.referrers ?? [],
                ).filter((referrer) => referrer.domain !== domain),
        }
      : null,
  };
}

async function compareDomains(domains: string[]): Promise<DomainComparison> {
  const names = [...new Set(domains.map(toGraphDomain))];
  const [manifest] = await readManifests();
  const records = await Promise.all(
    names.map((domain) => readLinkRecord(manifest, domain)),
  );
  return {
    index: toInfo(manifest),
    domains: names.map((domain, i) => toLookup(domain, records[i], manifest)),
  };
}

export const LinkIndexService = { getBacklinks, compareDomains } as const;
