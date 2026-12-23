import type { z } from "zod";
import { AppError } from "@/server/lib/errors";
import { buildCacheKey, getCached, setCached } from "@/server/lib/r2-cache";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";
import {
  findLinkRecord,
  LINK_INDEX_RECORD_BYTES,
  linkBlockOf,
  linkIndexEditionsSchema,
  linkIndexManifestSchema,
  type LinkIndexManifest,
  type LinkRecord,
} from "@/shared/link-index-format";

/**
 * Reads the free link index (src/shared/link-index-format.ts) from wherever it
 * is published. The project publishes one every month on GitHub Releases; a
 * server can point LINK_INDEX_URL at its own copy instead.
 *
 *   <base>/link-index/editions.json
 *   <base>/link-index-<edition>/{manifest.json,index.bin,links-<n>.bin}
 */
const DEFAULT_BASE_URL =
  "https://github.com/ventra-rocket/EchoSEO/releases/download";
const TIMEOUT_MS = 15_000;
const DAY_SECONDS = 24 * 60 * 60;
// An edition never changes once published.
const EDITION_TTL_SECONDS = 60 * DAY_SECONDS;
// Far above a real block; stops a wrong index from filling the Worker's memory.
const MAX_BLOCK_BYTES = 4 * 1024 * 1024;

async function baseUrl(): Promise<string> {
  const configured = await getOptionalEnvValue("LINK_INDEX_URL");
  return (configured ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function unavailable(reason: string): AppError {
  console.warn("link-index.unavailable:", reason);
  return new AppError(
    "UPSTREAM_UNAVAILABLE",
    `The free link index is not available: ${reason}`,
    { provider: "link-index" },
  );
}

async function request(url: string, range?: { start: number; length: number }) {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: range
        ? { Range: `bytes=${range.start}-${range.start + range.length - 1}` }
        : {},
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw unavailable(`${url}: ${String(error)}`);
  }
  // A host that ignores Range would send gigabytes.
  if (response.status !== (range ? 206 : 200)) {
    await response.body?.cancel();
    throw unavailable(`${url} answered HTTP ${response.status}`);
  }
  return response;
}

async function cachedJson<T>(
  url: string,
  schema: z.ZodType<T>,
  ttlSeconds: number,
): Promise<T> {
  const key = await buildCacheKey("link-index", { url });
  const cached = schema.safeParse(await getCached(key));
  if (cached.success) return cached.data;

  const response = await request(url);
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw unavailable(`${url} has an unknown format`);
  await setCached(key, parsed.data, ttlSeconds).catch((error) => {
    console.error("link-index.cache-write failed:", error);
  });
  return parsed.data;
}

/** The published editions' manifests, newest first; at most two. */
export async function readManifests(): Promise<LinkIndexManifest[]> {
  const base = await baseUrl();
  const editions = await cachedJson(
    `${base}/link-index/editions.json`,
    linkIndexEditionsSchema.min(1),
    DAY_SECONDS,
  );
  return Promise.all(
    editions
      .slice(0, 2)
      .map((edition) =>
        cachedJson(
          `${base}/link-index-${edition}/manifest.json`,
          linkIndexManifestSchema,
          EDITION_TTL_SECONDS,
        ),
      ),
  );
}

export async function readLinkRecord(
  manifest: LinkIndexManifest,
  domain: string,
): Promise<LinkRecord | null> {
  const base = `${await baseUrl()}/link-index-${manifest.edition}`;
  const entry = await request(`${base}/index.bin`, {
    start: linkBlockOf(domain) * LINK_INDEX_RECORD_BYTES,
    length: LINK_INDEX_RECORD_BYTES,
  });
  const view = new DataView(await entry.arrayBuffer());
  const part = manifest.parts[view.getUint32(0, true)];
  const start = view.getUint32(4, true);
  const length = view.getUint32(8, true);
  if (!part || length === 0 || length > MAX_BLOCK_BYTES) {
    throw unavailable(`${manifest.edition} has a broken index`);
  }
  const block = await request(`${base}/${part}`, { start, length });
  if (!block.body) throw unavailable(`${part} is empty`);
  const text = await new Response(
    block.body.pipeThrough(new DecompressionStream("gzip")),
  ).text();
  return findLinkRecord(text, domain);
}
