/**
 * Builds the free link index from Common Crawl's monthly domain graph.
 *
 *   pnpm link-index:build --out ./link-index [--work ./link-graph-work]
 *                         [--edition cc-main-2026-oct-nov-dec]
 *
 * Downloads about 7 GB and needs about 10 GB of memory and 20 GB of disk. See
 * docs/LINK_INDEX.md. The format is described in src/shared/link-index-format.ts.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
  LINK_INDEX_VERSION,
  type LinkIndexManifest,
} from "../../src/shared/link-index-format";
import { readGraphProperties, visitGraph } from "./bvgraph";
import { DomainNames, forEachLine } from "./domain-names";
import { downloadFile } from "./download";
import { IndexWriter } from "./index-writer";
import { Popularity } from "./popularity";

const MAX_REFERRERS = 200;
const TAB = 9;
const HASH = 35;

const started = Date.now();
function log(message: string) {
  const minutes = ((Date.now() - started) / 60_000).toFixed(1);
  const memory = Math.round(process.memoryUsage().rss / 1e9);
  console.log(`[${minutes} min, ${memory} GB] ${message}`);
}

async function latestEdition(): Promise<string> {
  const response = await fetch("https://index.commoncrawl.org/graphinfo.json");
  if (!response.ok) throw new Error(`graphinfo.json: HTTP ${response.status}`);
  const graphs = z
    .array(z.object({ id: z.string() }))
    .min(1)
    .parse(await response.json());
  return graphs[0].id;
}

function parseNumber(bytes: Buffer, start: number, end: number): number {
  let value = 0;
  for (let i = start; i < end; i++) value = value * 10 + bytes[i] - 48;
  return value;
}

/** Keeps the best-ranked linking domains without sorting millions of them. */
class BestRanks {
  readonly ranks = new Uint32Array(MAX_REFERRERS * 2);

  /** Fills `ranks` and returns how many it holds. */
  collect(rankOf: Uint32Array, list: Int32Array, count: number): number {
    const { ranks } = this;
    let size = 0;
    let worst = Infinity;
    for (let i = 0; i < count; i++) {
      const rank = rankOf[list[i]];
      if (rank >= worst) continue;
      ranks[size++] = rank;
      if (size === ranks.length) {
        ranks.sort();
        size = MAX_REFERRERS;
        worst = ranks[size - 1];
      }
    }
    ranks.subarray(0, size).sort();
    return Math.min(size, MAX_REFERRERS);
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      out: { type: "string" },
      work: { type: "string", default: "./link-graph-work" },
      edition: { type: "string" },
    },
  });
  if (!values.out) throw new Error("Pass --out <directory>");
  const edition = values.edition ?? (await latestEdition());
  const workDir = join(values.work, edition);
  mkdirSync(workDir, { recursive: true });
  mkdirSync(values.out, { recursive: true });

  const base = `https://data.commoncrawl.org/projects/hyperlinkgraph/${edition}/domain/${edition}-domain`;
  const files = {
    properties: join(workDir, "t.properties"),
    graph: join(workDir, "t.graph"),
    vertices: join(workDir, "vertices.gz"),
    ranks: join(workDir, "ranks.gz"),
  };
  log(`Downloading ${edition}`);
  await downloadFile(`${base}-t.properties`, files.properties);
  await downloadFile(`${base}-t.graph`, files.graph);
  await downloadFile(`${base}-vertices.txt.gz`, files.vertices);
  await downloadFile(`${base}-ranks.txt.gz`, files.ranks);
  const graph = readGraphProperties(files.properties);

  log("Reading domain names");
  const names = new DomainNames(graph.nodes);
  await forEachLine(files.vertices, (bytes, start, end) => {
    const nameStart = bytes.indexOf(TAB, start) + 1;
    const nameEnd = bytes.indexOf(TAB, nameStart);
    if (parseNumber(bytes, start, nameStart - 1) !== names.size) {
      throw new Error(`Vertex ids are not consecutive at ${names.size}`);
    }
    names.add(bytes, nameStart, nameEnd === -1 ? end : Math.min(nameEnd, end));
  });
  if (names.size !== graph.nodes) {
    throw new Error(`${names.size} names for ${graph.nodes} domains`);
  }
  names.buildLookup();

  log("Reading ranks");
  const rankOf = new Uint32Array(graph.nodes);
  const idOf = new Uint32Array(graph.nodes + 1);
  await forEachLine(files.ranks, (bytes, start, end) => {
    if (bytes[start] === HASH) return;
    // harmonicc_pos, harmonicc_val, pr_pos, pr_val, host_rev, n_hosts
    let field = start;
    for (let i = 0; i < 4; i++) field = bytes.indexOf(TAB, field) + 1;
    const fieldEnd = bytes.indexOf(TAB, field);
    const id = names.find(
      bytes,
      field,
      fieldEnd === -1 ? end : Math.min(fieldEnd, end),
    );
    if (id === -1) return;
    const rank = parseNumber(bytes, start, bytes.indexOf(TAB, start));
    rankOf[id] = rank;
    idOf[rank] = id;
  });
  const unranked = rankOf.indexOf(0);
  if (unranked !== -1) throw new Error(`${names.name(unranked)} has no rank`);

  log("Reading popularity lists");
  const popularity = new Popularity(graph.nodes);
  const popularityMonth = await popularity.load(names, workDir);
  names.dropLookup();

  log("Reading links");
  const writer = new IndexWriter(values.out);
  const best = new BestRanks();
  let arcs = 0;
  let linkedDomains = 0;
  visitGraph(files.graph, graph, (node, list, count) => {
    arcs += count;
    if (node % 10_000_000 === 0 && node > 0) log(`${node} domains`);
    if (count === 0) return;
    linkedDomains++;
    const kept = best.collect(rankOf, list, count);
    writer.add(names.name(node), rankOf[node], count, best.ranks, kept);
  });
  // The strongest check on the decoder: one wrong bit and the total is off.
  if (arcs !== graph.arcs) {
    throw new Error(`Decoded ${arcs} links, expected ${graph.arcs}`);
  }

  log("Writing the index");
  const parts = await writer.finish({
    nodes: graph.nodes,
    nameOfRank: (rank) => names.name(idOf[rank]),
    popularityOfRank: (rank) => popularity.format(idOf[rank]),
  });
  const manifest: LinkIndexManifest = {
    version: LINK_INDEX_VERSION,
    edition,
    nodes: graph.nodes,
    arcs: graph.arcs,
    linkedDomains,
    maxReferrers: MAX_REFERRERS,
    popularityMonth,
    parts,
  };
  writeFileSync(
    join(values.out, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  log(`Done: ${linkedDomains} domains in ${parts.length} files`);
}

await main();
