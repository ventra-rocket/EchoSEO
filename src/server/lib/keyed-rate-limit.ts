import { checkIpRateLimit } from "@/server/services/seo-check/rate-limit-do";

/** Counts one attempt against `key`; resolves whether it is still allowed. */
export type KeyedRateLimiter = (key: string) => Promise<boolean>;

/**
 * A fixed-window limiter on the rate-limit Durable Object the free checker and
 * the invite throttle already use, so it needs no binding of its own. Each
 * caller gives its keys a distinct prefix so counters are never shared.
 *
 * Fails open, logged under `[label] fail_open`: these guards cap abuse, and a
 * limiter outage must not take the guarded route down with it.
 */
export function createDurableRateLimiter(
  namespace: Parameters<typeof checkIpRateLimit>[0],
  options: { limit: number; windowMs: number; label: string },
): KeyedRateLimiter {
  return async (key) => {
    try {
      const decision = await checkIpRateLimit(namespace, key, options);
      return decision.allowed;
    } catch (error) {
      console.error(`[${options.label}] fail_open`, error);
      return true;
    }
  };
}
