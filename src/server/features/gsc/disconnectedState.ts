import {
  GscNotConnectedError,
  isExpectedGrantFailure,
} from "@/server/features/gsc/services/GscService";
import { GscApiError } from "@/server/lib/gscClient";

/** The page's answer to a failed GSC read, or null for a real fault (429, 5xx)
 *  the caller rethrows. A disabled Search Console API is a deployment setup
 *  fault reconnecting can't fix, so it gets its own state ahead of the
 *  connect card shown for a missing or dead/denied grant. */
export function disconnectedState(
  error: unknown,
): { connected: false; apiDisabled?: true } | null {
  if (error instanceof GscApiError && error.apiDisabled) {
    return { connected: false as const, apiDisabled: true as const };
  }
  if (error instanceof GscNotConnectedError || isExpectedGrantFailure(error)) {
    return { connected: false as const };
  }
  return null;
}
