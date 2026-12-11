import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import { getDataforseoKeyResolver } from "@/server/lib/dataforseo/credential-context";
import { getRequiredEnvValue } from "@/server/lib/runtime-env";
import type { ErrorCode } from "@/shared/error-codes";
// Type-only: erased at compile, so no runtime cycle with envelope.ts.
import type {
  DataforseoResponseLike,
  DataforseoTaskLike,
} from "@/server/lib/dataforseo/envelope";

const API_BASE = "https://api.dataforseo.com";
const MAX_DATAFORSEO_ERROR_PAYLOAD_LENGTH = 1600;
// Safety ceiling on any live call (Lighthouse is the slowest, ~tens of seconds).
const DATAFORSEO_REQUEST_TIMEOUT_MS = 60_000;
// Retry idempotent reads on transient 5xx. Total attempts = retries + 1; the
// shared request-timeout signal still caps overall wall time.
const DATAFORSEO_MAX_RETRIES = 2;
const DATAFORSEO_RETRY_BACKOFF_MS = 250;

/**
 * Translates a DataForSEO HTTP/task failure into a product-specific AppError
 * (e.g. "backlinks not enabled", "billing issue"). Returns null when the
 * failure isn't one this classifier recognises, so the caller can fall back to
 * a generic error. See {@link createDataforseoAccessClassifier}.
 */
export type DataforseoErrorClassifier = (
  status: number | undefined,
  details: string,
  path: string,
) => AppError | null;

// Enough for DataForSEO's own explanation without letting a long upstream
// message dominate the log line; the untruncated body stays in `responseBody`.
const MAX_DATAFORSEO_STATUS_MESSAGE_LENGTH = 200;

/**
 * DataForSEO answers every failure with its own `status_code` and
 * `status_message` in the body — the actual reason, where the HTTP status only
 * says which category it falls into. A 403, for instance, is `40104` ("verify
 * your account") or `40200` (out of funds) or a suspension, and those need
 * completely different responses from the operator.
 *
 * That distinction used to be captured into error metadata and then dropped
 * before anything logged it, so production tail showed only
 * `DataForSEO HTTP 403 on <path>` — the category, never the reason. Lifting the
 * pair into the message means every existing log and error surface carries it
 * without each one having to know about DataForSEO's envelope.
 */
const dataforseoErrorEnvelopeSchema = z.object({
  status_code: z.number(),
  status_message: z.string().optional(),
});

function formatDataforseoStatusSuffix(rawText: string): string {
  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    return "";
  }

  const parsed = dataforseoErrorEnvelopeSchema.safeParse(json);
  if (!parsed.success) return "";

  const { status_code: statusCode, status_message: statusMessage } =
    parsed.data;
  if (!statusMessage) return ` (${statusCode})`;

  const message =
    statusMessage.length > MAX_DATAFORSEO_STATUS_MESSAGE_LENGTH
      ? `${statusMessage.slice(0, MAX_DATAFORSEO_STATUS_MESSAGE_LENGTH)}...`
      : statusMessage;
  return ` (${statusCode}: ${message})`;
}

function formatDataforseoErrorPayload(value: unknown): string {
  const text =
    typeof value === "string"
      ? value
      : (() => {
          try {
            return JSON.stringify(value);
          } catch {
            return String(value);
          }
        })();

  return text.length > MAX_DATAFORSEO_ERROR_PAYLOAD_LENGTH
    ? `${text.slice(0, MAX_DATAFORSEO_ERROR_PAYLOAD_LENGTH)}... [truncated]`
    : text;
}

function formatDataforseoRequestPath(url: RequestInfo): string {
  const rawUrl = typeof url === "string" ? url : url.url;
  try {
    return new URL(rawUrl).pathname;
  } catch {
    return rawUrl;
  }
}

/**
 * A request-deadline abort as UPSTREAM_UNAVAILABLE; any other error as is.
 * Both abort flavours mean "we ran out of time": the shared budget rejects with
 * TimeoutError, a caller-supplied signal with AbortError. Unclassified they
 * escaped as an anonymous INTERNAL_ERROR ("an unexpected error occurred").
 */
function asDataforseoTimeoutError(error: unknown, url: RequestInfo): unknown {
  if (
    !(error instanceof Error) ||
    (error.name !== "TimeoutError" && error.name !== "AbortError")
  ) {
    return error;
  }
  const path = formatDataforseoRequestPath(url);
  const timeoutError = new AppError(
    "UPSTREAM_UNAVAILABLE",
    `DataForSEO request timed out on ${path}`,
    { provider: "dataforseo", providerPath: path },
  );
  timeoutError.name = "DataForSEOTimeoutError";
  // Non-reportable, so the error handlers won't log it; keep it visible.
  console.warn("dataforseo.upstream-timeout", {
    event: "dataforseo.upstream-timeout",
    path,
  });
  return timeoutError;
}

/**
 * The deadline also covers the body: a slow response can send its headers in
 * time and still run out the clock while the body streams in. Buffer it here,
 * where the abort can still be named, and hand back an already-complete copy.
 */
async function withBufferedBody(
  response: Response,
  url: RequestInfo,
): Promise<Response> {
  let body: ArrayBuffer;
  try {
    body = await response.arrayBuffer();
  } catch (error) {
    throw asDataforseoTimeoutError(error, url);
  }
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/**
 * The single authenticated `fetch` used by every DataForSEO call. Throws on
 * non-2xx; task-level failures
 * (which return HTTP 200) are handled downstream by {@link assertOk}. An
 * optional classifier maps recognised HTTP failures to product errors.
 */
function createAuthenticatedFetch(
  classify?: DataforseoErrorClassifier,
  maxServerErrorRetries = DATAFORSEO_MAX_RETRIES,
) {
  return async (url: RequestInfo, init?: RequestInit): Promise<Response> => {
    // Prefer the ambient per-organization key set by the metering chokepoint
    // (`runWithDataforseoKey`); fall back to the global operator key when no
    // resolver is in scope, preserving the pre-BYO behavior for self-host and
    // global-key requests.
    const resolver = getDataforseoKeyResolver();
    const apiKey = resolver
      ? await resolver()
      : await getRequiredEnvValue("DATAFORSEO_API_KEY");
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Basic ${apiKey}`);
    // Resolve the signal once so retries share the overall request timeout
    // rather than restarting a fresh 60s budget on each attempt.
    const signal =
      init?.signal ?? AbortSignal.timeout(DATAFORSEO_REQUEST_TIMEOUT_MS);

    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await fetch(url, { ...init, headers, signal });
      } catch (error) {
        // Deliberately not retried: a call that ran past the deadline may
        // already be billed by DataForSEO, so replaying it could pay twice.
        throw asDataforseoTimeoutError(error, url);
      }
      if (response.ok) return withBufferedBody(response, url);

      // Transient upstream 5xx on an idempotent read -> back off and retry.
      if (response.status >= 500 && attempt < maxServerErrorRetries) {
        await new Promise((resolve) =>
          setTimeout(resolve, DATAFORSEO_RETRY_BACKOFF_MS * (attempt + 1)),
        );
        continue;
      }

      let rawText: string;
      try {
        rawText = await response.text();
      } catch (error) {
        throw asDataforseoTimeoutError(error, url);
      }
      const path = formatDataforseoRequestPath(url);
      const classified = classify?.(response.status, rawText, path);
      if (classified) throw classified;

      const code: ErrorCode =
        response.status >= 500
          ? "UPSTREAM_UNAVAILABLE"
          : response.status === 429
            ? "RATE_LIMITED"
            : // 401 is a rejected credential; 403 is a credential DataForSEO
              // accepts attached to an account it will not serve yet — an
              // unverified account, exhausted funds, a suspension. Both are the
              // operator's DataForSEO account to fix, so both belong to the
              // actionable auth-failure surface rather than to INTERNAL_ERROR,
              // which reads as "EchoSEO broke" and tells the user nothing.
              response.status === 401 || response.status === 403
              ? "DATAFORSEO_AUTH_FAILED"
              : "INTERNAL_ERROR";
      const error = new AppError(
        code,
        `DataForSEO HTTP ${response.status} on ${path}${formatDataforseoStatusSuffix(rawText)}`,
        {
          provider: "dataforseo",
          providerStatus: String(response.status),
          providerPath: path,
          responseBody: formatDataforseoErrorPayload(rawText),
        },
      );
      error.name = "DataForSEOHttpError";
      if (code === "UPSTREAM_UNAVAILABLE") {
        console.warn("dataforseo.upstream-http-failed", {
          event: "dataforseo.upstream-http-failed",
          path,
          status: response.status,
        });
      }
      throw error;
    }
  };
}

type DataforseoRequestOptions = {
  /** Maps a recognised access / billing HTTP failure to a product error. */
  classify?: DataforseoErrorClassifier;
  /**
   * Set 0 for billed, non-idempotent calls (Lighthouse, task_post): a 5xx does
   * not prove the provider skipped the charge, so those must never be
   * replayed. Defaults to retrying idempotent reads on transient 5xx.
   */
  maxServerErrorRetries?: number;
};

async function requestDataforseo<TTask extends DataforseoTaskLike>(
  method: "GET" | "POST",
  path: string,
  body: unknown,
  options: DataforseoRequestOptions,
): Promise<DataforseoResponseLike<TTask> | null> {
  const doFetch = createAuthenticatedFetch(
    options.classify,
    options.maxServerErrorRetries,
  );
  const url = `${API_BASE}${path}`;
  const response = await doFetch(url, {
    method,
    headers: {
      Accept: "application/json",
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
    },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
  // The body was already buffered inside the deadline by the fetch wrapper.
  const text = await response.text();
  if (text === "") return null;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the task type is the caller's claim about the payload; billing metadata and fields we act on are validated downstream (envelope.ts + section Zod schemas)
  return JSON.parse(text) as DataforseoResponseLike<TTask>;
}

/**
 * POST `tasks` (DataForSEO's standard array-of-task-payloads body) to an
 * endpoint and return the parsed response envelope. Auth is read per call from
 * the ambient key resolver or the Worker env.
 */
export function dataforseoPost<
  TTask extends DataforseoTaskLike = DataforseoTaskLike,
>(
  path: string,
  tasks: unknown[],
  options: DataforseoRequestOptions = {},
): Promise<DataforseoResponseLike<TTask> | null> {
  return requestDataforseo("POST", path, tasks, options);
}

/** GET a DataForSEO endpoint (task_get collection). */
export function dataforseoGet<
  TTask extends DataforseoTaskLike = DataforseoTaskLike,
>(
  path: string,
  options: DataforseoRequestOptions = {},
): Promise<DataforseoResponseLike<TTask> | null> {
  return requestDataforseo("GET", path, undefined, options);
}
