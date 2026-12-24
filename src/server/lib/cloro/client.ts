import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import { getRequiredEnvValue } from "@/server/lib/runtime-env";

const CLORO_API_BASE = "https://api.cloro.dev";
// A live Google read usually takes 5-20 seconds. A Worker holds six connections
// open at once, so part of a rank-check batch waits its turn inside this limit.
const CLORO_TIMEOUT_MS = 100_000;
const MAX_ATTEMPTS = 4;

const errorBodySchema = z.object({
  error: z.object({
    code: z.string().optional(),
    message: z.string().optional(),
  }),
});

function toAppError(
  status: number,
  code: string | undefined,
  message: string | undefined,
): AppError {
  const reason = message ?? code ?? "no reason given";
  const details = { provider: "cloro", httpStatus: String(status) };
  if (status === 401 || status === 403) {
    return new AppError(
      "DATA_SOURCE_REJECTED",
      `Cloro HTTP ${status}: ${reason}. Check CLORO_API_KEY and the plan's remaining credits.`,
      details,
    );
  }
  if (status === 429) {
    return new AppError("RATE_LIMITED", `Cloro HTTP 429: ${reason}`, details);
  }
  return new AppError(
    status === 400 ? "VALIDATION_ERROR" : "UPSTREAM_UNAVAILABLE",
    `Cloro HTTP ${status}: ${reason}`,
    details,
  );
}

/**
 * Calls Cloro and returns the parsed JSON body.
 *
 * Two failures are safe to repeat: a full concurrency queue, which Cloro
 * refuses before doing any work, and a 5xx on a GET. A failed POST may already
 * have been charged, so it is never replayed.
 */
export async function requestCloro(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  timeoutMs = CLORO_TIMEOUT_MS,
): Promise<unknown> {
  const apiKey = await getRequiredEnvValue("CLORO_API_KEY");
  const signal = AbortSignal.timeout(timeoutMs);
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  const init: RequestInit =
    method === "POST"
      ? {
          method,
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { method, headers };

  for (let attempt = 1; ; attempt++) {
    let response: Response;
    let text: string;
    try {
      response = await fetch(`${CLORO_API_BASE}${path}`, { ...init, signal });
      text = await response.text();
    } catch (error) {
      throw new AppError(
        "UPSTREAM_UNAVAILABLE",
        signal.aborted
          ? "Cloro timed out"
          : `Cloro request failed: ${error instanceof Error ? error.message : String(error)}`,
        { provider: "cloro" },
      );
    }

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    if (response.ok) return json;

    const { code, message } = errorBodySchema.safeParse(json).data?.error ?? {};
    const repeatable =
      (response.status === 429 && code === "CONCURRENCY_LIMIT_EXCEEDED") ||
      (method === "GET" && response.status >= 500);
    if (!repeatable || attempt >= MAX_ATTEMPTS || signal.aborted) {
      throw toAppError(response.status, code, message);
    }
    await new Promise((resolve) =>
      setTimeout(resolve, 1000 * 2 ** (attempt - 1) + Math.random() * 500),
    );
  }
}
