import { ENFORCED_CSP, reportOnlyCsp } from "@/server/lib/csp";

/**
 * Adds the security headers to a response the app rendered.
 *
 * Everything gets nosniff, a referrer policy that keeps paths and queries off
 * cross-origin requests, a Permissions-Policy turning off sensors the app never
 * uses, and HSTS when served over https (a self-hosted instance on plain http
 * has no TLS to pin, and browsers ignore HSTS over http anyway).
 *
 * The Content-Security-Policy goes on HTML documents that carry no policy of
 * their own, so a route that sets its own stricter CSP keeps it (two CSP
 * headers intersect, so adding a second could only confuse things). What is
 * enforced is ENFORCED_CSP. Hosted deployments also send the full policy
 * report-only; `cspNonce` is the nonce the document's inline scripts carry
 * (router.tsx).
 */
export function withSecurityHeaders(
  request: Request,
  response: Response,
  options: {
    cspNonce: string;
    reportOnly: boolean;
    posthogHost: string | undefined;
  },
): Response {
  // A WebSocket upgrade's response can't be rebuilt, and has no use for these.
  if (response.status === 101) return response;
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  const url = new URL(request.url);
  if (url.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  const contentType = headers.get("content-type") ?? "";
  if (
    contentType.startsWith("text/html") &&
    !headers.has("content-security-policy")
  ) {
    headers.set("Content-Security-Policy", ENFORCED_CSP);
    if (options.reportOnly) {
      headers.set(
        "Content-Security-Policy-Report-Only",
        reportOnlyCsp({
          nonce: options.cspNonce,
          host: url.host,
          posthogHost: options.posthogHost,
        }),
      );
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
