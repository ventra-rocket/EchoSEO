import { z } from "zod";

const ERROR_CODES = [
  "UNAUTHENTICATED",
  "AUTH_CONFIG_MISSING",
  "PAYMENT_REQUIRED",
  "INSUFFICIENT_CREDITS",
  "FORBIDDEN",
  "NOT_FOUND",
  "AUDIT_CAPACITY_REACHED",
  "AUDIT_VERIFICATION_REQUIRED",
  "VALIDATION_ERROR",
  "CRAWL_TARGET_BLOCKED",
  "BACKLINKS_NOT_ENABLED",
  "BACKLINKS_BILLING_ISSUE",
  "AI_SEARCH_NOT_ENABLED",
  "AI_SEARCH_BILLING_ISSUE",
  "DATAFORSEO_AUTH_FAILED",
  "DATAFORSEO_KEY_MISSING",
  // No configured service can ask the chosen AI engines.
  "AI_SOURCE_MISSING",
  // Cloro or OpenRouter refused the key, or its balance ran out.
  "DATA_SOURCE_REJECTED",
  "RATE_LIMITED",
  "UPSTREAM_UNAVAILABLE",
  "TARGET_BEHIND_AUTH",
  "CONFLICT",
  // Rank tracking: the domain is already tracked in that country and language
  // (active or archived), and an existing tracker's market can't be changed.
  // Dedicated codes because only the code survives `toClientError`.
  "RANK_TRACKER_EXISTS",
  "RANK_TRACKER_MARKET_LOCKED",
  "INTERNAL_ERROR",
] as const;

export const errorCodeSchema = z.enum(ERROR_CODES);

export type ErrorCode = z.infer<typeof errorCodeSchema>;

const NON_REPORTABLE_ERROR_CODES = new Set<ErrorCode>([
  "UNAUTHENTICATED",
  "NOT_FOUND",
  "PAYMENT_REQUIRED",
  "INSUFFICIENT_CREDITS",
  "VALIDATION_ERROR",
  // Expected form outcomes the dialog explains; nothing to investigate.
  "RANK_TRACKER_EXISTS",
  "RANK_TRACKER_MARKET_LOCKED",
  // The org simply hasn't connected a DataForSEO key yet — an expected
  // "not configured" state the UI turns into a setup CTA, not a fault to log.
  "DATAFORSEO_KEY_MISSING",
  "AI_SOURCE_MISSING",
  // The operator's key or balance, not a fault in the app.
  "DATA_SOURCE_REJECTED",
  // A 429 is the rate limiter doing its job, not a fault to investigate. The
  // public report page polls while a check runs, so one visitor behind a shared
  // NAT can emit a long 429 run — capturing each one is pure noise and cost.
  "RATE_LIMITED",
  // The visitor asked us to check a site whose content is behind a login/SSO
  // gate — an expected "can't check this target" outcome, not a fault.
  "TARGET_BEHIND_AUTH",
  // The crawl was larger than an unverified domain is allowed — a policy state
  // the launch form explains and the user resolves by lowering the page limit or
  // connecting a matching Search Console property. Not a fault to investigate.
  "AUDIT_VERIFICATION_REQUIRED",
  // An external provider (DataForSEO, a crawled site) failing on its own side:
  // nothing in the app to fix, and the flakes drowned real exceptions. The
  // error handlers only log what they capture, so the DataForSEO throw sites
  // warn themselves to keep the provider's failure rate visible.
  "UPSTREAM_UNAVAILABLE",
]);

export function isErrorCode(value: string): value is ErrorCode {
  return errorCodeSchema.safeParse(value).success;
}

export function shouldCaptureAppErrorCode(
  code: ErrorCode | null | undefined,
): boolean {
  return code == null || !NON_REPORTABLE_ERROR_CODES.has(code);
}
