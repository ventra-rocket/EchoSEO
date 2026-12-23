import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeSync,
} from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { gzip, gzipSync } from "node:zlib";
import {
  authorityScore,
  LINK_BLOCKS,
  LINK_INDEX_RECORD_BYTES,
  linkBlockOf,
} from "../../src/shared/link-index-format";

const gzipAsync = promisify(gzip);
const SPOOLS = 256;
const SPOOL_BUFFER_BYTES = 1024 * 1024;
// GitHub refuses release files of 2 GiB and more.
const MAX_PART_BYTES = 1_900_000_000;
const COMPRESS_CONCURRENCY = 8;
const EMPTY_BLOCK = gzipSync("");

/**
 * Domains arrive in graph order but are stored by block, so they are first
 * spooled to disk as numbers and then written block by block.
 */
export class IndexWriter {
  private readonly fds: number[];
  private readonly buffers: Buffer[];
  private readonly used = new Int32Array(SPOOLS);
  private readonly spoolDir: string;

  constructor(private readonly outDir: string) {
    this.spoolDir = join(outDir, "spool");
    mkdirSync(this.spoolDir, { recursive: true });
    this.fds = Array.from({ length: SPOOLS }, (_, i) =>
      openSync(this.spoolPath(i), "w"),
    );
    this.buffers = Array.from({ length: SPOOLS }, () =>
      Buffer.allocUnsafe(SPOOL_BUFFER_BYTES),
    );
  }

  private spoolPath(spool: number) {
    return join(this.spoolDir, `${spool}.bin`);
  }

  private flush(spool: number) {
    writeSync(this.fds[spool], this.buffers[spool], 0, this.used[spool]);
    this.used[spool] = 0;
  }

  /** `ranks` holds the linking domains as ranks, best first. */
  add(
    domain: string,
    rank: number,
    total: number,
    ranks: Uint32Array,
    count: number,
  ) {
    const spool = Math.floor(linkBlockOf(domain) / (LINK_BLOCKS / SPOOLS));
    const bytes = 12 + count * 4;
    if (this.used[spool] + bytes > SPOOL_BUFFER_BYTES) this.flush(spool);
    const buffer = this.buffers[spool];
    let at = this.used[spool];
    at = buffer.writeUInt32LE(rank, at);
    at = buffer.writeUInt32LE(total, at);
    at = buffer.writeUInt32LE(count, at);
    for (let i = 0; i < count; i++) at = buffer.writeUInt32LE(ranks[i], at);
    this.used[spool] = at;
  }

  async finish(source: {
    nodes: number;
    nameOfRank: (rank: number) => string;
    popularityOfRank: (rank: number) => string;
  }): Promise<string[]> {
    for (let spool = 0; spool < SPOOLS; spool++) {
      this.flush(spool);
      closeSync(this.fds[spool]);
    }
    const index = Buffer.alloc(LINK_BLOCKS * LINK_INDEX_RECORD_BYTES);
    const parts: string[] = [];
    let part = -1;
    let fd = -1;
    let offset = Infinity;

    for (let spool = 0; spool < SPOOLS; spool++) {
      const blocks = this.readSpool(spool, source);
      const first = spool * (LINK_BLOCKS / SPOOLS);
      for (let at = 0; at < blocks.length; at += COMPRESS_CONCURRENCY) {
        const packed = await Promise.all(
          blocks
            .slice(at, at + COMPRESS_CONCURRENCY)
            .map((lines) =>
              lines.length > 0
                ? gzipAsync(lines.join("\n"), { level: 7 })
                : EMPTY_BLOCK,
            ),
        );
        for (const [i, block] of packed.entries()) {
          if (offset + block.length > MAX_PART_BYTES) {
            if (fd !== -1) closeSync(fd);
            part++;
            parts.push(`links-${part}.bin`);
            fd = openSync(join(this.outDir, parts[part]), "w");
            offset = 0;
          }
          const record = (first + at + i) * LINK_INDEX_RECORD_BYTES;
          index.writeUInt32LE(part, record);
          index.writeUInt32LE(offset, record + 4);
          index.writeUInt32LE(block.length, record + 8);
          writeSync(fd, block);
          offset += block.length;
        }
      }
    }
    closeSync(fd);
    const indexFd = openSync(join(this.outDir, "index.bin"), "w");
    writeSync(indexFd, index);
    closeSync(indexFd);
    rmSync(this.spoolDir, { recursive: true });
    return parts;
  }

  private readSpool(
    spool: number,
    source: Parameters<IndexWriter["finish"]>[0],
  ): string[][] {
    const blocks = Array.from(
      { length: LINK_BLOCKS / SPOOLS },
      (): string[] => [],
    );
    const bytes = readFileSync(this.spoolPath(spool));
    let at = 0;
    while (at < bytes.length) {
      const rank = bytes.readUInt32LE(at);
      const total = bytes.readUInt32LE(at + 4);
      const count = bytes.readUInt32LE(at + 8);
      at += 12;
      let referrers = "";
      let score = -1;
      for (let i = 0; i < count; i++, at += 4) {
        const referrerRank = bytes.readUInt32LE(at);
        const next = authorityScore(referrerRank, source.nodes);
        referrers += next === score ? "," : `${referrers ? ";" : ""}${next}:`;
        score = next;
        referrers += source.nameOfRank(referrerRank);
      }
      const domain = source.nameOfRank(rank);
      blocks[linkBlockOf(domain) % blocks.length].push(
        `${domain}|${rank}|${total}|${source.popularityOfRank(rank)}|${referrers}`,
      );
    }
    return blocks;
  }
}
