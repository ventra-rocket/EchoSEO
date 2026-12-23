/** What the free link index says about one domain, ready to show. */
export interface LinkProfile {
  domain: string;
  /** 0-100, from the domain's place in Common Crawl's link graph. */
  authority: number;
  /** Place among all domains in the graph; 1 has the strongest links. */
  rank: number;
  /** All linking domains found. `referrers` lists at most the best ones. */
  linkingDomains: number;
  popularity: Array<{ country: string; bucket: number }>;
  referrers: Array<{ domain: string; authority: number }>;
}

export interface LinkIndexInfo {
  /** The months crawled, e.g. "2026-oct-nov-dec". */
  period: string;
  domainsInGraph: number;
  maxReferrers: number;
}

export type LinkLookup =
  | { state: "found"; profile: LinkProfile }
  /** The index has no link to this domain. Not proof that there is none. */
  | { state: "not_found"; domain: string };

export interface LinkChanges {
  previousPeriod: string;
  previousLinkingDomains: number;
  /** Null when either period lists only the best linking domains. */
  gained: Array<{ domain: string; authority: number }> | null;
  lost: Array<{ domain: string; authority: number }> | null;
}

export interface BacklinkReport {
  index: LinkIndexInfo;
  lookup: LinkLookup;
  /** Null without an earlier period to compare with. */
  changes: LinkChanges | null;
  competitor: {
    lookup: LinkLookup;
    /**
     * Domains linking to the competitor and not to the target. Null when the
     * target has more linking domains than the index lists, because a missing
     * one may only be unlisted.
     */
    gap: Array<{ domain: string; authority: number }> | null;
  } | null;
}

export interface DomainComparison {
  index: LinkIndexInfo;
  /** In the order asked for. */
  domains: LinkLookup[];
}

export const MAX_COMPARED_DOMAINS = 5;
