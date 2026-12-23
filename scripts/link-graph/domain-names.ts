import { createReadStream } from "node:fs";
import { createGunzip } from "node:zlib";

const NEWLINE = 10;

/** Streams a gzip text file line by line as bytes, without making strings. */
export async function forEachLine(
  path: string,
  visit: (bytes: Buffer, start: number, end: number) => void,
) {
  let rest: Buffer = Buffer.alloc(0);
  const stream = createReadStream(path, {
    highWaterMark: 4 * 1024 * 1024,
  }).pipe(createGunzip({ chunkSize: 1024 * 1024 }));
  for await (const chunk of stream as AsyncIterable<Buffer>) {
    const bytes = rest.length > 0 ? Buffer.concat([rest, chunk]) : chunk;
    let start = 0;
    for (;;) {
      const end = bytes.indexOf(NEWLINE, start);
      if (end === -1) break;
      visit(bytes, start, end);
      start = end + 1;
    }
    rest = Buffer.from(bytes.subarray(start));
  }
  if (rest.length > 0) visit(rest, 0, rest.length);
}

/**
 * All domain names of a graph by node id, kept as bytes: 126 million JavaScript
 * strings would not fit in memory. Names are stored as Common Crawl writes them,
 * labels reversed ("vn.com.example").
 */
export class DomainNames {
  private bytes = Buffer.allocUnsafe(1 << 28);
  private readonly ends: Uint32Array;
  private table: Int32Array | null = null;
  private count = 0;

  constructor(private readonly nodes: number) {
    this.ends = new Uint32Array(nodes);
  }

  get size() {
    return this.count;
  }

  /** Names must be added in id order. */
  add(source: Buffer, start: number, end: number) {
    const at = this.count === 0 ? 0 : this.ends[this.count - 1];
    const next = at + end - start;
    if (next > this.bytes.length) {
      const grown = Buffer.allocUnsafe(this.bytes.length * 2);
      this.bytes.copy(grown, 0, 0, at);
      this.bytes = grown;
    }
    source.copy(this.bytes, at, start, end);
    this.ends[this.count++] = next;
  }

  /** The normal form, "example.com.vn". */
  name(id: number): string {
    const start = id === 0 ? 0 : this.ends[id - 1];
    return this.bytes
      .toString("latin1", start, this.ends[id])
      .split(".")
      .reverse()
      .join(".");
  }

  private hash(source: Buffer, start: number, end: number): number {
    let hash = 0x811c9dc5;
    for (let i = start; i < end; i++) {
      hash = Math.imul(hash ^ source[i], 0x01000193);
    }
    return (hash ^ (hash >>> 15)) >>> 0;
  }

  /** Enables `find`. Uses about 8 bytes per domain until `dropLookup`. */
  buildLookup() {
    const slots = 2 ** Math.ceil(Math.log2(this.nodes * 1.5));
    const table = new Int32Array(slots).fill(-1);
    for (let id = 0; id < this.count; id++) {
      const start = id === 0 ? 0 : this.ends[id - 1];
      let slot = this.hash(this.bytes, start, this.ends[id]) % slots;
      while (table[slot] !== -1) slot = (slot + 1) % slots;
      table[slot] = id;
    }
    this.table = table;
  }

  dropLookup() {
    this.table = null;
  }

  /** The id of a reversed name, or -1. */
  find(source: Buffer, start: number, end: number): number {
    if (!this.table) throw new Error("buildLookup() first");
    const { table, ends, bytes } = this;
    let slot = this.hash(source, start, end) % table.length;
    for (;;) {
      const id = table[slot];
      if (id === -1) return -1;
      const from = id === 0 ? 0 : ends[id - 1];
      if (
        ends[id] - from === end - start &&
        bytes.compare(source, start, end, from, ends[id]) === 0
      ) {
        return id;
      }
      slot = (slot + 1) % table.length;
    }
  }
}
