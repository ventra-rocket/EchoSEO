import { createWriteStream, existsSync, renameSync, statSync } from "node:fs";
import { pipeline } from "node:stream/promises";

const MAX_ATTEMPTS = 8;

async function* readChunks(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    yield value;
  }
}

/** Downloads once, continuing after a dropped connection. */
export async function downloadFile(url: string, path: string): Promise<void> {
  if (existsSync(path)) return;
  const partial = `${path}.partial`;
  for (let attempt = 1; ; attempt++) {
    const have = existsSync(partial) ? statSync(partial).size : 0;
    try {
      const response = await fetch(url, {
        headers: have > 0 ? { Range: `bytes=${have}-` } : {},
      });
      // 416: the file was already complete.
      if (response.status !== 416) {
        if (!response.ok || !response.body) {
          throw new Error(`HTTP ${response.status}`);
        }
        await pipeline(
          readChunks(response.body),
          createWriteStream(partial, {
            flags: response.status === 206 ? "a" : "w",
          }),
        );
      }
      renameSync(partial, path);
      return;
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS) {
        throw new Error(`Could not download ${url}`, { cause: error });
      }
      console.warn(`${url}: ${String(error)}, retrying`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 10_000));
    }
  }
}
