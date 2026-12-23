import { closeSync, openSync, readFileSync, readSync } from "node:fs";

/**
 * Sequential reader for WebGraph's BVGraph format, the compressed form Common
 * Crawl publishes its graphs in. Common Crawl's transposed graph already lists,
 * for each domain, the domains linking to it, so one pass over it is enough.
 *
 * Format: https://webgraph.di.unimi.it/docs/it/unimi/dsi/webgraph/BVGraph.html
 * Only the default codes are supported (gamma, unary, zeta residuals).
 */
const CHUNK_BYTES = 32 * 1024 * 1024;

class BitReader {
  private readonly fd: number;
  private readonly bytes = Buffer.alloc(CHUNK_BYTES + 16);
  private bit = 0;
  private limit = 0;

  constructor(path: string) {
    this.fd = openSync(path, "r");
    this.refill();
  }

  /** Moves the unread tail to the front and fills the rest from the file. */
  private refill() {
    const from = this.bit >>> 3;
    const end = this.limit === 0 ? 0 : CHUNK_BYTES;
    this.bytes.copy(this.bytes, 0, from, end);
    let filled = end - from;
    while (filled < CHUNK_BYTES) {
      const read = readSync(
        this.fd,
        this.bytes,
        filled,
        CHUNK_BYTES - filled,
        null,
      );
      if (read === 0) {
        this.bytes.fill(0, filled);
        break;
      }
      filled += read;
    }
    this.bit &= 7;
    // Every read looks at most 8 bytes ahead.
    this.limit = (CHUNK_BYTES - 8) * 8;
  }

  private peek32(): number {
    if (this.bit >= this.limit) this.refill();
    const { bytes, bit } = this;
    const at = bit >>> 3;
    const shift = bit & 7;
    const word =
      (bytes[at] << 24) |
      (bytes[at + 1] << 16) |
      (bytes[at + 2] << 8) |
      bytes[at + 3];
    return shift === 0
      ? word >>> 0
      : ((word << shift) | (bytes[at + 4] >>> (8 - shift))) >>> 0;
  }

  bits(count: number): number {
    if (count === 0) return 0;
    const value = this.peek32() >>> (32 - count);
    this.bit += count;
    return value;
  }

  unary(): number {
    let zeros = 0;
    for (;;) {
      const run = Math.clz32(this.peek32());
      if (run < 32) {
        this.bit += run + 1;
        return zeros + run;
      }
      this.bit += 32;
      zeros += 32;
    }
  }

  gamma(): number {
    const msb = this.unary();
    return ((1 << msb) | this.bits(msb)) - 1;
  }

  zeta(k: number): number {
    const h = this.unary();
    const left = 1 << (h * k);
    const m = this.bits(h * k + k - 1);
    return m < left ? m + left - 1 : (m << 1) + this.bits(1) - 1;
  }

  close() {
    closeSync(this.fd);
  }
}

/** Zigzag: 0, -1, 1, -2, 2 ... */
function toSigned(value: number): number {
  return value % 2 === 0 ? value / 2 : -(value + 1) / 2;
}

export interface GraphProperties {
  nodes: number;
  arcs: number;
  windowSize: number;
  minIntervalLength: number;
  zetaK: number;
}

export function readGraphProperties(path: string): GraphProperties {
  const properties = new Map(
    readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line.includes("=") && !line.startsWith("#"))
      .map((line) => {
        const at = line.indexOf("=");
        return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
      }),
  );
  if (properties.get("compressionflags")) {
    throw new Error(
      `Unsupported BVGraph codes: ${properties.get("compressionflags")}`,
    );
  }
  const number = (key: string) => {
    const value = Number(properties.get(key));
    if (!Number.isFinite(value)) throw new Error(`Missing ${key} in ${path}`);
    return value;
  };
  return {
    nodes: number("nodes"),
    arcs: number("arcs"),
    windowSize: number("windowsize"),
    minIntervalLength: number("minintervallength"),
    zetaK: number("zetak"),
  };
}

/**
 * Calls `visit(node, successors, count)` for every node in order. `successors`
 * is ascending and reused between calls: read it before returning.
 */
export function visitGraph(
  path: string,
  properties: GraphProperties,
  visit: (node: number, successors: Int32Array, count: number) => void,
) {
  const { nodes, windowSize, minIntervalLength, zetaK } = properties;
  const reader = new BitReader(path);
  const slots = windowSize + 1;
  const lists = Array.from({ length: slots }, () => new Int32Array(64));
  const counts = new Int32Array(slots);

  for (let node = 0; node < nodes; node++) {
    const slot = node % slots;
    const degree = reader.gamma();
    counts[slot] = degree;
    if (degree === 0) {
      visit(node, lists[slot], 0);
      continue;
    }
    if (lists[slot].length < degree) lists[slot] = new Int32Array(degree * 2);
    const list = lists[slot];
    let size = 0;
    let sources = 0;

    const reference = windowSize > 0 ? reader.unary() : 0;
    if (reference > 0) {
      const from = (node - reference) % slots;
      const base = lists[from];
      const baseCount = counts[from];
      const blocks = reader.gamma();
      let at = 0;
      for (let block = 0; block < blocks; block++) {
        const length = reader.gamma() + (block === 0 ? 0 : 1);
        if (block % 2 === 0) {
          for (let i = 0; i < length; i++) list[size++] = base[at + i];
        }
        at += length;
      }
      // An even number of blocks means the rest of the list is copied too.
      if (blocks % 2 === 0) {
        while (at < baseCount) list[size++] = base[at++];
      }
      if (size > 0) sources++;
    }

    if (size < degree && minIntervalLength > 0) {
      const intervals = reader.gamma();
      let previous = 0;
      for (let i = 0; i < intervals; i++) {
        const left =
          i === 0
            ? toSigned(reader.gamma()) + node
            : reader.gamma() + previous + 1;
        const length = reader.gamma() + minIntervalLength;
        for (let j = 0; j < length; j++) list[size++] = left + j;
        previous = left + length;
      }
      if (intervals > 0) sources++;
    }

    if (size < degree) {
      let value = node + toSigned(reader.zeta(zetaK));
      list[size++] = value;
      while (size < degree) {
        value += reader.zeta(zetaK) + 1;
        list[size++] = value;
      }
      sources++;
    }
    if (sources > 1) list.subarray(0, degree).sort();
    visit(node, list, degree);
  }
  reader.close();
}
