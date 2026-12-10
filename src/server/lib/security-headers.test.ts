import { expect, it } from "vitest";
import { withSecurityHeaders } from "./security-headers";

const APP = "https://app.echoseo.ventrarocket.vn";
const options = { cspNonce: "abc", reportOnly: false, posthogHost: undefined };
const html = (headers: Record<string, string> = {}) =>
  new Response("<html></html>", {
    headers: { "content-type": "text/html; charset=utf-8", ...headers },
  });

it("forbids third-party framing of app documents and pins https", () => {
  const { headers } = withSecurityHeaders(new Request(APP), html(), options);

  expect(headers.get("Content-Security-Policy")).toBe(
    "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
  );
  expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(headers.get("Strict-Transport-Security")).toBe("max-age=31536000");
  expect(headers.has("Content-Security-Policy-Report-Only")).toBe(false);
});

it("keeps a route's own policy and referrer policy", () => {
  const { headers } = withSecurityHeaders(
    new Request(APP),
    html({
      "content-security-policy": "default-src 'none'",
      "referrer-policy": "no-referrer",
    }),
    options,
  );

  expect(headers.get("Content-Security-Policy")).toBe("default-src 'none'");
  expect(headers.get("Referrer-Policy")).toBe("no-referrer");
});

it("sends the full policy report-only, with this response's nonce, when asked", () => {
  const { headers } = withSecurityHeaders(new Request(APP), html(), {
    ...options,
    reportOnly: true,
  });

  expect(headers.get("Content-Security-Policy-Report-Only")).toContain(
    "script-src 'self' 'nonce-abc'",
  );
});

it("puts no policy on non-HTML and no HSTS on plain http", () => {
  const { headers } = withSecurityHeaders(
    new Request("http://localhost:3001/api/x"),
    Response.json({ ok: true }),
    options,
  );

  expect(headers.has("Content-Security-Policy")).toBe(false);
  expect(headers.has("Strict-Transport-Security")).toBe(false);
  expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
});
