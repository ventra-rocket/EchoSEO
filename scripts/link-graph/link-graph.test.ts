import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import {
  findLinkRecord,
  LINK_INDEX_RECORD_BYTES,
  linkBlockOf,
} from "@/shared/link-index-format";
import { readGraphProperties, visitGraph } from "./bvgraph";
import { DomainNames } from "./domain-names";
import { IndexWriter } from "./index-writer";

const dir = mkdtempSync(join(tmpdir(), "link-graph-"));
afterAll(() => rmSync(dir, { recursive: true }));

const unary = (value: number) => `${"0".repeat(value)}1`;
const binary = (value: number, width: number) =>
  width === 0 ? "" : value.toString(2).padStart(width, "0");
function gamma(value: number) {
  const msb = 31 - Math.clz32(value + 1);
  return unary(msb) + binary((value + 1) & ((1 << msb) - 1), msb);
}
function zeta3(value: number) {
  const next = value + 1;
  const h = Math.floor((31 - Math.clz32(next)) / 3);
  const left = 1 << (h * 3);
  return next - left < left
    ? unary(h) + binary(next - left, h * 3 + 2)
    : unary(h) + binary(next, h * 3 + 3);
}
const signed = (value: number) => (value >= 0 ? value * 2 : -value * 2 - 1);

function writeBits(path: string, bits: string) {
  const bytes = Buffer.alloc(Math.ceil(bits.length / 8));
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") bytes[i >> 3] |= 128 >> (i & 7);
  }
  writeFileSync(path, bytes);
}

describe("visitGraph", () => {
  it("decodes residuals, intervals and lists copied from earlier nodes", () => {
    const graph = join(dir, "t.graph");
    writeBits(
      graph,
      [
        // 0: residuals 3, 9, 40
        gamma(3) + unary(0) + gamma(0),
        zeta3(signed(3 - 0)) + zeta3(9 - 3 - 1) + zeta3(40 - 9 - 1),
        // 1: nothing
        gamma(0),
        // 2: interval 10..14, then residual 1 (before the node itself)
        gamma(6) + unary(0) + gamma(1),
        gamma(signed(10 - 2)) + gamma(5 - 4) + zeta3(signed(1 - 2)),
        // 3: from node 0 copy 3, skip 9, copy the rest; plus residual 5
        gamma(3) + unary(3) + gamma(2) + gamma(1) + gamma(0),
        gamma(0) + zeta3(signed(5 - 3)),
        // 4: all of node 3
        gamma(3) + unary(1) + gamma(0),
      ].join(""),
    );
    const lists: number[][] = [];
    visitGraph(
      graph,
      { nodes: 5, arcs: 15, windowSize: 7, minIntervalLength: 4, zetaK: 3 },
      (_node, list, count) => lists.push([...list.subarray(0, count)]),
    );
    expect(lists).toEqual([
      [3, 9, 40],
      [],
      [1, 10, 11, 12, 13, 14],
      [3, 5, 40],
      [3, 5, 40],
    ]);
  });

  it("refuses a graph written with other codes", () => {
    const path = join(dir, "t.properties");
    writeFileSync(path, "nodes=1\narcs=0\ncompressionflags=RESIDUALS_DELTA\n");
    expect(() => readGraphProperties(path)).toThrow("RESIDUALS_DELTA");
  });
});

describe("DomainNames", () => {
  it("finds ids by reversed name", () => {
    const names = new DomainNames(3);
    for (const name of ["com.a", "com.a-b", "vn.com.shop"]) {
      names.add(Buffer.from(name), 0, name.length);
    }
    names.buildLookup();
    const find = (name: string) =>
      names.find(Buffer.from(name), 0, name.length);
    expect(["com.a", "com.a-b", "vn.com.shop", "com"].map(find)).toEqual([
      0, 1, 2, -1,
    ]);
    expect(names.name(2)).toBe("shop.com.vn");
  });
});

describe("IndexWriter", () => {
  it("writes records the app can read back", async () => {
    const names = ["", "big.com", "mid.org", "shop.vn", "solo.net"];
    const writer = new IndexWriter(dir);
    writer.add("shop.vn", 3, 5000, Uint32Array.of(1, 2, 4), 3);
    writer.add("mid.org", 2, 1, Uint32Array.of(1), 1);
    const parts = await writer.finish({
      nodes: 100,
      nameOfRank: (rank) => names[rank],
      popularityOfRank: (rank) => (rank === 3 ? "5000:th,vn;1000000:*" : ""),
    });

    const read = (domain: string) => {
      const index = readFileSync(join(dir, "index.bin"));
      const at = linkBlockOf(domain) * LINK_INDEX_RECORD_BYTES;
      const [part, start, length] = [0, 4, 8].map((o) =>
        index.readUInt32LE(at + o),
      );
      const file = readFileSync(join(dir, parts[part]));
      const block = gunzipSync(file.subarray(start, start + length));
      return findLinkRecord(block.toString(), domain);
    };
    expect(read("shop.vn")).toEqual({
      domain: "shop.vn",
      rank: 3,
      total: 5000,
      popularity: [
        { country: "th", bucket: 5000 },
        { country: "vn", bucket: 5000 },
        { country: "*", bucket: 1_000_000 },
      ],
      referrers: [
        { domain: "big.com", authority: 100 },
        { domain: "mid.org", authority: 85 },
        { domain: "solo.net", authority: 70 },
      ],
    });
    expect(read("mid.org")?.popularity).toEqual([]);
    expect(read("solo.net")).toBeNull();
  });
});

describe("findLinkRecord", () => {
  it("matches whole domains only", () => {
    const block = "my-a.vn|9|1||5:b.vn\na.vn|7|1||5:c.vn";
    expect(findLinkRecord(block, "a.vn")?.rank).toBe(7);
    expect(findLinkRecord(block, "my-a.vn")?.rank).toBe(9);
    expect(findLinkRecord(block, "y-a.vn")).toBeNull();
    expect(findLinkRecord(block, "b.vn")).toBeNull();
  });
});
