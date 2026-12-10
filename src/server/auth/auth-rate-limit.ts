import { z } from "zod";
import {
  createDurableRateLimiter,
  type KeyedRateLimiter,
} from "@/server/lib/keyed-rate-limit";

// The Better Auth routes that take a password guess or send an email to an
// address the caller names. Sign-up has its own Turnstile and email checks.
const THROTTLED_PATHS: Record<string, true> = {
  "/api/auth/sign-in/email": true,
  "/api/auth/request-password-reset": true,
  "/api/auth/reset-password": true,
  "/api/auth/send-verification-email": true,
};

const bodySchema = z.object({ email: z.string().min(1).max(320) });

/**
 * Throttles password sign-in and the reset and verification emails, so
 * passwords can't be guessed and an inbox can't be flooded at machine speed.
 * Counted per IP, and per email address so guesses spread over many IPs still
 * add up against one account. Returns the 429 to send, or null to carry on.
 *
 * Better Auth's own limiter is in-memory, which on Workers is per isolate, so
 * it never engages; the counter has to live outside the isolate.
 */
export async function throttleAuthRequest(
  request: Request,
  allowAttempt: KeyedRateLimiter,
): Promise<Response | null> {
  if (
    request.method !== "POST" ||
    !Object.hasOwn(THROTTLED_PATHS, new URL(request.url).pathname)
  ) {
    return null;
  }
  const keys: string[] = [];
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) keys.push(`auth-ip:${ip}`);
  // A clone, so Better Auth still reads the body. /reset-password carries a
  // token instead of an email, and is counted per IP alone.
  const body = bodySchema.safeParse(
    await request
      .clone()
      .json()
      .catch(() => null),
  );
  if (body.success) {
    keys.push(`auth-email:${body.data.email.trim().toLowerCase()}`);
  }

  for (const key of keys) {
    if (!(await allowAttempt(key))) {
      return Response.json(
        { message: "Too many attempts. Try again in a minute." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }
  }
  return null;
}

/**
 * The Durable-Object limiter for these routes. Keys carry an `auth-` prefix so
 * they never share a counter with the free checker's or the invite throttle's.
 * 20 a minute is generous enough that no real person or shared office IP hits
 * it, and tight enough that guessing at machine speed stalls.
 */
export function durableAuthAttemptLimiter(
  namespace: Parameters<typeof createDurableRateLimiter>[0],
): KeyedRateLimiter {
  return createDurableRateLimiter(namespace, {
    limit: 20,
    windowMs: 60 * 1000,
    label: "auth-rate-limit",
  });
}
