import { join } from "node:path";
import { getDomain } from "tldts";
import { z } from "zod";
import { WORLDWIDE } from "../../src/shared/link-index-format";
import { forEachLine, type DomainNames } from "./domain-names";
import { downloadFile } from "./download";

/** Chrome's most visited sites, cached monthly from Google's public CrUX data. */
const REPOSITORY = "zakird/crux-top-lists";
const treeSchema = z.object({
  tree: z.array(z.object({ path: z.string() })),
});

interface PopularityList {
  country: string;
  path: string;
}

/** The latest month every kind of list has, and its files. */
function latestLists(paths: string[]): {
  month: string;
  lists: PopularityList[];
} {
  const files = paths.flatMap((path) => {
    const match =
      /^data\/(?:global|country\/([a-z]{2}))\/(\d{6})\.csv\.gz$/.exec(path);
    return match
      ? [{ path, country: match[1] ?? WORLDWIDE, month: match[2] }]
      : [];
  });
  const month = files
    .filter((file) => file.country === WORLDWIDE)
    .reduce((latest, file) => (file.month > latest ? file.month : latest), "");
  return { month, lists: files.filter((file) => file.month === month) };
}

/**
 * Traffic buckets per domain. Lists are by origin; a domain takes the best
 * bucket of its origins. Entries are chained by node id to stay small.
 */
export class Popularity {
  private readonly heads: Int32Array;
  private readonly next: number[] = [];
  private readonly entries: Array<{ country: string; bucket: number }> = [];

  constructor(nodes: number) {
    this.heads = new Int32Array(nodes).fill(-1);
  }

  private add(id: number, country: string, bucket: number) {
    for (let at = this.heads[id]; at !== -1; at = this.next[at]) {
      const entry = this.entries[at];
      if (entry.country === country) {
        entry.bucket = Math.min(entry.bucket, bucket);
        return;
      }
    }
    this.next.push(this.heads[id]);
    this.heads[id] = this.entries.push({ country, bucket }) - 1;
  }

  /** `5000:vn,th;1000000:*` */
  format(id: number): string {
    const byBucket = new Map<number, string[]>();
    for (let at = this.heads[id]; at !== -1; at = this.next[at]) {
      const { country, bucket } = this.entries[at];
      const countries = byBucket.get(bucket);
      if (countries) countries.push(country);
      else byBucket.set(bucket, [country]);
    }
    return [...byBucket]
      .sort(([a], [b]) => a - b)
      .map(([bucket, countries]) => `${bucket}:${countries.sort().join(",")}`)
      .join(";");
  }

  async load(names: DomainNames, workDir: string): Promise<string> {
    const response = await fetch(
      `https://api.github.com/repos/${REPOSITORY}/git/trees/main?recursive=1`,
    );
    if (!response.ok) throw new Error(`${REPOSITORY}: HTTP ${response.status}`);
    const { tree } = treeSchema.parse(await response.json());
    const { month, lists } = latestLists(tree.map((file) => file.path));
    for (const { country, path } of lists) {
      const local = join(
        workDir,
        `popularity-${month}-${country === WORLDWIDE ? "world" : country}.csv.gz`,
      );
      await downloadFile(
        `https://raw.githubusercontent.com/${REPOSITORY}/main/${path}`,
        local,
      );
      await forEachLine(local, (bytes, start, end) => {
        const [origin, bucket] = bytes
          .toString("latin1", start, end)
          .split(",");
        const domain = getDomain(origin);
        const size = Number(bucket);
        if (!domain || !(size > 0)) return;
        const reversed = Buffer.from(domain.split(".").reverse().join("."));
        const id = names.find(reversed, 0, reversed.length);
        if (id !== -1) this.add(id, country, size);
      });
    }
    return month;
  }
}
