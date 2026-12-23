/**
 * The free link index: who links to a domain, for every domain in Common Crawl's
 * monthly web graph. `scripts/link-graph` builds it and publishes it as static
 * files; the app reads one domain with two small range requests.
 *
 * - `manifest.json`: LinkIndexManifest.
 * - `index.bin`: one 12-byte record per block: part, offset, length (uint32 LE).
 * - `links-<n>.bin`: gzip blocks end to end. A domain is in block
 *   `linkBlockOf(domain)`, one text line per domain.
 *
 * Line: `domain|rank|total|popularity|referrers`
 * - popularity: `5000:vn,th;1000000:*`, traffic bucket to countries, `*` = world.
 * - referrers: `62:a.com,b.org;58:c.vn`, authority score to domains, best first.
 */
import { z } from "zod";

export const LINK_INDEX_VERSION = 1;
export const LINK_BLOCKS = 65_536;
export const LINK_INDEX_RECORD_BYTES = 12;
export const WORLDWIDE = "*";

export const linkIndexManifestSchema = z.object({
  version: z.literal(LINK_INDEX_VERSION),
  /** Common Crawl's name for the graph, e.g. cc-main-2026-oct-nov-dec. */
  edition: z.string(),
  /** Domains and links in the whole graph. */
  nodes: z.number(),
  arcs: z.number(),
  /** Domains with at least one linking domain. */
  linkedDomains: z.number(),
  /** Linking domains kept per domain; `total` still counts all of them. */
  maxReferrers: z.number(),
  /** Month of the Chrome popularity lists, YYYYMM. */
  popularityMonth: z.string().nullable(),
  parts: z.array(z.string()),
});
export type LinkIndexManifest = z.infer<typeof linkIndexManifestSchema>;

/** Editions on offer, newest first. */
export const linkIndexEditionsSchema = z.array(
  z.string().regex(/^[a-z0-9-]+$/),
);

export interface LinkRecord {
  domain: string;
  /** Position by harmonic centrality among all domains; 1 is the best linked. */
  rank: number;
  /** All linking domains, including the ones not listed. */
  total: number;
  /** Chrome traffic buckets: among the `bucket` most visited sites of a country. */
  popularity: Array<{ country: string; bucket: number }>;
  referrers: Array<{ domain: string; authority: number }>;
}

/** FNV-1a over the ASCII domain name. */
export function linkBlockOf(domain: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < domain.length; i++) {
    hash = Math.imul(hash ^ domain.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0) % LINK_BLOCKS;
}

/**
 * 0-100 from the rank on a log scale, because the 1st and 1,000th best linked
 * sites differ more than the 1,000,000th and 1,001,000th.
 */
export function authorityScore(rank: number, nodes: number): number {
  if (rank <= 0 || nodes <= 1) return 0;
  return Math.max(0, Math.round(100 * (1 - Math.log(rank) / Math.log(nodes))));
}

function parseGroups<T>(
  text: string,
  build: (key: number, name: string) => T,
): T[] {
  if (!text) return [];
  return text.split(";").flatMap((group) => {
    const colon = group.indexOf(":");
    const key = Number(group.slice(0, colon));
    return group
      .slice(colon + 1)
      .split(",")
      .map((name) => build(key, name));
  });
}

export function findLinkRecord(
  block: string,
  domain: string,
): LinkRecord | null {
  const start = block.startsWith(`${domain}|`)
    ? 0
    : block.indexOf(`\n${domain}|`) + 1;
  if (start === 0 && !block.startsWith(`${domain}|`)) return null;
  const end = block.indexOf("\n", start);
  const [, rank, total, popularity, referrers] = block
    .slice(start, end === -1 ? undefined : end)
    .split("|");
  return {
    domain,
    rank: Number(rank),
    total: Number(total),
    popularity: parseGroups(popularity, (bucket, country) => ({
      country,
      bucket,
    })),
    referrers: parseGroups(referrers, (authority, name) => ({
      domain: name,
      authority,
    })),
  };
}
