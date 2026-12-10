import { expect, it, vi } from "vitest";
import { handleCspReport, reportOnlyCsp } from "./csp";

vi.mock("@/server/services/seo-check/rate-limit-do", () => ({
  checkIpRateLimit: vi.fn(),
}));

const POSTHOG_HOST = "https://us.i.posthog.com";
const APP = "https://app.echoseo.ventrarocket.vn";
const ASSET = `${APP}/assets/index.js`;
const allowAll = async () => true;

const report = (fields: Record<string, unknown>, ip = "203.0.113.1") => {
  const body = JSON.stringify({ "csp-report": fields });
  return new Request(`${APP}/api/csp-report`, {
    method: "POST",
    headers: {
      "cf-connecting-ip": ip,
      "content-length": String(body.length),
    },
    body,
  });
};

it("allows inline scripts by nonce only, plus Turnstile and PostHog's bundle host", () => {
  const directives = reportOnlyCsp({
    nonce: "abc",
    host: "app.echoseo.ventrarocket.vn",
    posthogHost: POSTHOG_HOST,
  }).split("; ");

  expect(directives.find((d) => d.startsWith("script-src"))).toBe(
    "script-src 'self' 'nonce-abc' 'report-sample' https://challenges.cloudflare.com https://us.i.posthog.com https://us-assets.i.posthog.com",
  );
  expect(directives).toContain("frame-ancestors 'self'");
  expect(directives).not.toContain("'unsafe-inline'");
});

it("logs a report without the query strings its URLs carried", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const response = await handleCspReport(
    report({
      "effective-directive": "img-src",
      "blocked-uri": "https://evil.example/px.png?d=secret",
      "document-uri": `${APP}/reset-password?token=secret`,
    }),
    allowAll,
    POSTHOG_HOST,
  );

  expect(response.status).toBe(204);
  expect(warn).toHaveBeenCalledWith(
    "[csp-report]",
    JSON.stringify({
      ours: "no",
      directive: "img-src",
      blocked: "https://evil.example/px.png",
      page: `${APP}/reset-password`,
    }),
  );
});

it.each([
  ["an extension script", { "source-file": "chrome-extension" }],
  [
    "an extension script, as Safari names it",
    { "source-file": "safari-web-extension://abcdef/content.js" },
  ],
  ["an extension resource", { "blocked-uri": "moz-extension" }],
  [
    "a script Firefox runs for an extension",
    { "source-file": "sandbox eval code" },
  ],
  [
    "a frame an extension drew",
    { "document-uri": "about", "blocked-uri": "https://fonts.example/x.woff2" },
  ],
])("drops a violation caused by %s", async (_case, fields) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  await handleCspReport(report(fields), allowAll, POSTHOG_HOST);
  expect(warn).not.toHaveBeenCalled();
});

it.each([
  [
    "yes",
    "a host the app runs scripts from, refused under another directive",
    {
      "effective-directive": "connect-src",
      "blocked-uri": "https://challenges.cloudflare.com/cdn-cgi/x",
    },
  ],
  [
    "yes",
    "a script one of the app's bundles added",
    {
      "effective-directive": "script-src-elem",
      "blocked-uri": "https://cdn.vendor.example/sdk.js",
      "source-file": ASSET,
    },
  ],
  [
    "maybe",
    "an inline script",
    { "effective-directive": "script-src-elem", "blocked-uri": "inline" },
  ],
  [
    "no",
    "a font the app's bundle only laid out",
    {
      "effective-directive": "font-src",
      "blocked-uri": "https://fonts.example/inter.woff2",
      "source-file": ASSET,
    },
  ],
  [
    "no",
    "another site framing the page",
    { "violated-directive": "frame-ancestors 'self'", "blocked-uri": APP },
  ],
])("marks ours %s for %s", async (ours, _case, fields) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  await handleCspReport(report(fields), allowAll, POSTHOG_HOST);
  expect(warn).toHaveBeenCalledWith(
    "[csp-report]",
    expect.stringContaining(`"ours":"${ours}"`),
  );
});

it("refuses an oversized report and an IP over its limit", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const big = await handleCspReport(
    report({ "blocked-uri": "x".repeat(9000) }),
    allowAll,
    POSTHOG_HOST,
  );
  expect(big.status).toBe(413);

  const limiter = vi.fn(async () => false);
  const limited = await handleCspReport(report({}), limiter, POSTHOG_HOST);
  expect(limited.status).toBe(429);
  expect(limiter).toHaveBeenCalledWith("csp-report:203.0.113.1");
  expect(warn).not.toHaveBeenCalled();
});
