import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cache: new Map<string, unknown>(),
  baseUrl: undefined as string | undefined,
}));
vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: async () => mocks.baseUrl,
}));
vi.mock("@/server/lib/r2-cache", () => ({
  buildCacheKey: async (_prefix: string, params: unknown) =>
    JSON.stringify(params),
  getCached: async (key: string) => mocks.cache.get(key) ?? null,
  setCached: async (key: string, value: unknown) => {
    mocks.cache.set(key, value);
  },
}));

import { LinkIndexService } from "@/server/features/link-index/LinkIndexService";
import {
  LINK_BLOCKS,
  LINK_INDEX_RECORD_BYTES,
  linkBlockOf,
} from "@/shared/link-index-format";

const BASE = "https://index.test";
const files = new Map<string, Buffer>();
let ignoreRange = false;

function publish(edition: string, lines: string[], maxReferrers = 3) {
  const byBlock = new Map<number, string[]>();
  for (const line of lines) {
    const block = linkBlockOf(line.split("|")[0]);
    byBlock.set(block, [...(byBlock.get(block) ?? []), line]);
  }
  const index = Buffer.alloc(LINK_BLOCKS * LINK_INDEX_RECORD_BYTES);
  const empty = gzipSync("");
  const chunks = [empty];
  let offset = empty.length;
  for (let block = 0; block < LINK_BLOCKS; block++) {
    index.writeUInt32LE(empty.length, block * LINK_INDEX_RECORD_BYTES + 8);
  }
  for (const [block, content] of byBlock) {
    const packed = gzipSync(content.join("\n"));
    index.writeUInt32LE(offset, block * LINK_INDEX_RECORD_BYTES + 4);
    index.writeUInt32LE(packed.length, block * LINK_INDEX_RECORD_BYTES + 8);
    chunks.push(packed);
    offset += packed.length;
  }
  const root = `${BASE}/link-index-${edition}`;
  files.set(`${root}/index.bin`, index);
  files.set(`${root}/links-0.bin`, Buffer.concat(chunks));
  files.set(
    `${root}/manifest.json`,
    Buffer.from(
      JSON.stringify({
        version: 1,
        edition,
        nodes: 1000,
        arcs: 9,
        linkedDomains: lines.length,
        maxReferrers,
        popularityMonth: "202611",
        parts: ["links-0.bin"],
      }),
    ),
  );
}

function setEditions(...editions: string[]) {
  files.set(
    `${BASE}/link-index/editions.json`,
    Buffer.from(JSON.stringify(editions)),
  );
}

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const file = files.get(url);
  if (!file) return new Response("missing", { status: 404 });
  const range = /bytes=(\d+)-(\d+)/.exec(
    new Headers(init?.headers).get("range") ?? "",
  );
  if (!range || ignoreRange) return new Response(new Uint8Array(file));
  return new Response(
    new Uint8Array(file.subarray(Number(range[1]), Number(range[2]) + 1)),
    { status: 206 },
  );
});

beforeEach(() => {
  mocks.cache.clear();
  mocks.baseUrl = `${BASE}/`;
  files.clear();
  ignoreRange = false;
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const names = (list: Array<{ domain: string }> | null | undefined) =>
  list?.map((entry) => entry.domain);

describe("LinkIndexService.getBacklinks", () => {
  it("reports links, changes and the competitor gap", async () => {
    setEditions("cc-main-new", "cc-main-old");
    publish("cc-main-new", [
      "shop.vn|10|2|5000:vn|60:a.com;50:b.com",
      "rival.vn|5|3||60:a.com;40:shop.vn;30:c.com",
    ]);
    publish("cc-main-old", ["shop.vn|12|2||60:a.com;20:gone.com"]);

    const report = await LinkIndexService.getBacklinks({
      domain: "https://www.Shop.vn/page",
      competitor: "blog.rival.vn",
    });
    expect(report.lookup).toMatchObject({
      state: "found",
      profile: { domain: "shop.vn", authority: 67, linkingDomains: 2 },
    });
    expect(report.changes?.previousPeriod).toBe("old");
    expect(names(report.changes?.gained)).toEqual(["b.com"]);
    expect(names(report.changes?.lost)).toEqual(["gone.com"]);
    // Neither the shared domain nor the target itself is an opportunity.
    expect(names(report.competitor?.gap)).toEqual(["c.com"]);
  });

  it("claims no changes or gap when the list is cut short", async () => {
    setEditions("cc-main-new", "cc-main-old");
    publish("cc-main-new", [
      "shop.vn|10|900||60:a.com",
      "rival.vn|5|1||60:c.com",
    ]);
    publish("cc-main-old", ["shop.vn|12|1||60:b.com"]);
    const report = await LinkIndexService.getBacklinks({
      domain: "shop.vn",
      competitor: "rival.vn",
    });
    expect(report.changes).toMatchObject({
      previousLinkingDomains: 1,
      gained: null,
      lost: null,
    });
    expect(report.competitor?.gap).toBeNull();
  });

  it("says a domain is not in the index instead of reporting zero", async () => {
    setEditions("cc-main-new");
    publish("cc-main-new", ["shop.vn|10|1||60:a.com"]);
    const report = await LinkIndexService.getBacklinks({ domain: "tiny.vn" });
    expect(report.lookup).toEqual({ state: "not_found", domain: "tiny.vn" });
    expect(report.changes).toBeNull();
  });

  it("keeps the report when the previous crawl can't be read", async () => {
    setEditions("cc-main-new", "cc-main-old");
    publish("cc-main-new", ["shop.vn|10|1||60:a.com"]);
    publish("cc-main-old", []);
    files.delete(`${BASE}/link-index-cc-main-old/index.bin`);
    const report = await LinkIndexService.getBacklinks({ domain: "shop.vn" });
    expect(report.lookup.state).toBe("found");
    expect(report.changes).toBeNull();
  });

  it("fails clearly when nothing is published or the host ignores ranges", async () => {
    await expect(
      LinkIndexService.getBacklinks({ domain: "shop.vn" }),
    ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE" });
    setEditions("cc-main-new");
    publish("cc-main-new", ["shop.vn|10|1||60:a.com"]);
    ignoreRange = true;
    await expect(
      LinkIndexService.getBacklinks({ domain: "shop.vn" }),
    ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE" });
  });

  it("rejects a name that is not a real domain", async () => {
    await expect(
      LinkIndexService.getBacklinks({ domain: "not a domain" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("LinkIndexService.compareDomains", () => {
  it("keeps the asked order and drops repeats", async () => {
    setEditions("cc-main-new");
    publish("cc-main-new", ["b.vn|2|1||60:a.com", "a.vn|1|1||60:a.com"]);
    const { domains } = await LinkIndexService.compareDomains([
      "b.vn",
      "a.vn",
      "www.b.vn",
      "c.vn",
    ]);
    expect(
      domains.map((lookup) =>
        lookup.state === "found" ? lookup.profile.domain : `?${lookup.domain}`,
      ),
    ).toEqual(["b.vn", "a.vn", "?c.vn"]);
  });
});
