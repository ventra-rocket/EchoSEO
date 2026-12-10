import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import type { DataforseoErrorClassifier } from "@/server/lib/dataforseo/core";
import type { ErrorCode } from "@/shared/error-codes";

// ---------------------------------------------------------------------------
// Billing envelope — the load-bearing seam that carries each call's USD cost
// out to the single metering point in client.ts. Every section fetcher returns
// DataforseoApiResponse<T>; nothing else constructs a billing object.
// ---------------------------------------------------------------------------

export type DataforseoApiCallCost = {
  path: string[];
  costUsd: number;
};

export type DataforseoApiResponse<T> = {
  data: T;
  billing: DataforseoApiCallCost;
};

/**
 * Thrown when a DataForSEO task fails *after* it was billed (cost + path are
 * present). meterDataforseoCall catches this to charge the customer for the
 * failed-but-charged call before rethrowing. Do not throw this for access /
 * balance failures; classify those first even when DataForSEO includes billing
 * metadata on the failed task.
 */
export class DataforseoChargedTaskError extends AppError {
  constructor(
    message: string,
    public readonly billing: DataforseoApiCallCost,
    /**
     * INTERNAL_ERROR (our bug) by default; DataForSEO's own backend failures
     * pass UPSTREAM_UNAVAILABLE so the user reads "provider temporarily
     * unavailable" instead of "an unexpected error occurred".
     */
    code: ErrorCode = "INTERNAL_ERROR",
  ) {
    super(code, message);
    this.name = "DataforseoChargedTaskError";
  }
}

// cost / path / result_count arrive from the wire untyped and optional, so this is the one guard that guarantees we can bill a call.
const billingMetadataSchema = z.object({
  path: z.array(z.string()),
  cost: z.number(),
  result_count: z.number().nullable().optional(),
});

export interface DataforseoTaskLike {
  status_code?: number;
  status_message?: string;
  path?: string[];
  cost?: number;
  result_count?: number;
  result?: unknown[];
  [key: string]: unknown;
}

export interface DataforseoResponseLike<T extends DataforseoTaskLike> {
  status_code?: number;
  status_message?: string;
  tasks?: T[];
  [key: string]: unknown;
}

/** `task.result[0]` entry carrying an `items` list — the common live-endpoint
 *  shape. The index signature covers per-endpoint extras. */
export interface DataforseoItemsResult<TItem> {
  items?: TItem[] | null;
  total_count?: number | null;
  [key: string]: unknown;
}

/** Task whose `result` entries follow the `items` shape. Item types are the
 *  caller's claim about the payload; fields we act on are Zod-validated by
 *  the section fetchers. */
export interface DataforseoItemsTask<TItem> extends DataforseoTaskLike {
  result?: DataforseoItemsResult<TItem>[];
}

function tryBuildTaskBilling(task: unknown): DataforseoApiCallCost | null {
  const parsed = billingMetadataSchema.safeParse(task);
  if (!parsed.success) return null;
  return {
    path: parsed.data.path,
    costUsd: parsed.data.cost,
  };
}

export function buildTaskBilling(
  task: DataforseoTaskLike,
): DataforseoApiCallCost {
  const billing = tryBuildTaskBilling(task);
  if (!billing) {
    throw new AppError(
      "INTERNAL_ERROR",
      "DataForSEO task is missing billing metadata (path/cost)",
    );
  }
  return billing;
}

/**
 * DataForSEO's "No Search Results" (40501) — a successful empty result, not a
 * failure. Match on the status message, not the code alone: 40501 also covers
 * validation rejections like "Invalid Field: 'target'.", which are real charged
 * failures we must surface rather than mask as empty results.
 */
export function isNoResultsTask(task: DataforseoTaskLike): boolean {
  return (
    task.status_message?.toLowerCase().includes("no search results") ?? false
  );
}

/**
 * Status codes where DataForSEO's own backend failed — on a failed task inside
 * an HTTP 200, or on the whole response. These are provider outages, not our
 * bug. An explicit list, not a `>= 50000` range: 40101 "Internal SE Server
 * Error." (the one that actually fires) sits in the 40000 family, while 50100
 * "Not Implemented." means we posted a non-existent task or parameter and
 * 50001 "Error While Checking the Balance." is an account problem — both stay
 * INTERNAL_ERROR.
 * @see https://docs.dataforseo.com/v3/appendix/errors/
 */
const UPSTREAM_FAILURE_STATUS_CODES = new Set([
  40101, // Internal SE Server Error.
  40103, // Task execution failed, please try to resubmit.
  50000, // Internal Error.
  50301, // 3rd Party API Service Unavailable.
  50302, // Internal 3rd Party API Service Unavailable.
  50303, // Update in progress. Please try after a few minutes.
  50304, // This function temporarily unavailable.
  50401, // Internal Error - Timeout.
  50402, // Target page took too long to respond.
]);

function upstreamAwareCode(statusCode: number | undefined): ErrorCode {
  return statusCode !== undefined &&
    UPSTREAM_FAILURE_STATUS_CODES.has(statusCode)
    ? "UPSTREAM_UNAVAILABLE"
    : "INTERNAL_ERROR";
}

/**
 * Error for a response whose top-level status isn't a success. A top-level
 * 50000 "Internal Server Error." is a whole-request outage and classifies as
 * UPSTREAM_UNAVAILABLE exactly like a failed task does.
 */
export function failedResponseError(
  response: { status_code?: number; status_message?: string } | null,
  fallbackMessage: string,
): AppError {
  const code = upstreamAwareCode(response?.status_code);
  const message = response?.status_message || fallbackMessage;
  if (code === "UPSTREAM_UNAVAILABLE") {
    // Non-reportable, so nothing else logs it; keep the outage visible.
    console.warn("dataforseo.upstream-response-failed", {
      event: "dataforseo.upstream-response-failed",
      status: response?.status_code,
      message,
    });
  }
  return new AppError(code, message);
}

type AssertOkOptions = {
  /** Maps a recognised access / billing failure to a product error. */
  classify?: DataforseoErrorClassifier;
  /** Request path string handed to the classifier (e.g. "/v3/backlinks/summary/live"). */
  classifyPath?: string;
  /**
   * Treat a "no search results" task as an empty success. Keyed off the status
   * message, not status_code 40501 — DataForSEO reuses that code for charged
   * validation rejections, which must still surface.
   */
  treatNoResultsAsEmpty?: boolean;
};

/**
 * Validates that the top-level response and its first task both succeeded, and
 * returns that (caller-typed) task. The single status / billing ladder shared by
 * every endpoint:
 *  - access / balance failure -> classified AppError
 *  - DataForSEO's own backend erring, on the response or the task ->
 *    UPSTREAM_UNAVAILABLE
 *  - charged-but-failed task (cost present) -> DataforseoChargedTaskError
 */
export function assertOk<T extends DataforseoTaskLike>(
  response: DataforseoResponseLike<T> | null,
  options: AssertOkOptions = {},
): T {
  if (!response) {
    throw new AppError(
      "INTERNAL_ERROR",
      "DataForSEO returned an empty response",
    );
  }
  const { classify, classifyPath, treatNoResultsAsEmpty } = options;

  if (response.status_code !== 20000) {
    const message = response.status_message || "DataForSEO request failed";
    throw (
      classify?.(response.status_code, message, classifyPath ?? "") ??
      failedResponseError(response, message)
    );
  }

  const task = response.tasks?.[0];
  if (!task) {
    throw new AppError("INTERNAL_ERROR", "DataForSEO response missing task");
  }

  if (task.status_code !== 20000) {
    if (treatNoResultsAsEmpty && isNoResultsTask(task)) return task;

    const message = task.status_message || "DataForSEO task failed";
    const path = classifyPath ?? (task.path ? `/${task.path.join("/")}` : "");
    const classified = classify?.(task.status_code, message, path);
    if (classified) throw classified;

    // Still a charged-task error when billed, so an outage that DataForSEO
    // charged for stays metered; only its classification changes.
    const code = upstreamAwareCode(task.status_code);
    if (code === "UPSTREAM_UNAVAILABLE") {
      console.warn("dataforseo.upstream-task-failed", {
        event: "dataforseo.upstream-task-failed",
        path,
        status: task.status_code,
        message,
      });
    }
    const billing = tryBuildTaskBilling(task);
    if (billing) throw new DataforseoChargedTaskError(message, billing, code);

    throw new AppError(code, message);
  }

  return task;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Reads `task.result[0].total_count` for paginated list endpoints. */
export function parseTaskTotalCount(task: DataforseoTaskLike): number | null {
  const first = task.result?.[0];
  if (!isRecord(first)) return null;
  return typeof first.total_count === "number" ? first.total_count : null;
}

/** Reads `task.result[0].items`, validating against a Zod schema for loosely-typed endpoints. */
export function parseTaskItems<T extends z.ZodTypeAny>(
  endpoint: string,
  task: DataforseoTaskLike,
  itemSchema: T,
): Array<z.infer<T>> {
  const first = task.result?.[0];
  const items = isRecord(first) ? first.items : [];
  const parsed = z.array(itemSchema).safeParse(items ?? []);
  if (!parsed.success) {
    console.error(
      `dataforseo.${endpoint}.invalid-payload`,
      parsed.error.issues.slice(0, 5),
    );
    throw new AppError(
      "INTERNAL_ERROR",
      `DataForSEO ${endpoint} returned an invalid response shape`,
    );
  }
  return parsed.data;
}
