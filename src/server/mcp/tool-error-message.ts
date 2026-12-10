import { AppError } from "@/server/lib/errors";

/**
 * Error text an agent sees for one failed item in a batch tool call. A
 * provider outage says it is the provider's problem, so the agent retries
 * later instead of rewriting a request that was fine.
 */
export function toolErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return error instanceof AppError && error.code === "UPSTREAM_UNAVAILABLE"
    ? `${message} The data provider is temporarily unavailable; this is not a problem with the request.`
    : message;
}
