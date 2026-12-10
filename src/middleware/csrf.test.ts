import { isCsrfRequestAllowed } from "@tanstack/react-start";
import { describe, expect, it } from "vitest";
import { csrfOptions } from "./csrf";

const APP_ORIGIN = "https://app.echoseo.ventrarocket.vn";
const SERVER_FN_PATH = "/_serverFn/deleteProject";

/**
 * Whether our CSRF middleware lets the request through: skipped by the filter,
 * or validated by TanStack Start's check with our options — the same two
 * steps the framework middleware runs.
 */
async function passes(
  headers: Record<string, string>,
  options: { url?: string; handlerType?: "serverFn" | "router" } = {},
) {
  const request = new Request(options.url ?? `${APP_ORIGIN}${SERVER_FN_PATH}`, {
    method: "POST",
    headers,
  });
  const ctx = {
    request,
    pathname: new URL(request.url).pathname,
    context: { cspNonce: "n" },
    handlerType: options.handlerType ?? "serverFn",
    next: async () => {
      throw new Error("not reached");
    },
  };
  if (!csrfOptions.filter(ctx)) return true;
  return isCsrfRequestAllowed(csrfOptions, ctx);
}

describe("server function CSRF middleware", () => {
  it("rejects a cross-site page driving a server function", async () => {
    expect(await passes({ Origin: "https://evil.test" })).toBe(false);
    expect(await passes({ "Sec-Fetch-Site": "cross-site" })).toBe(false);
  });

  it("rejects a sibling subdomain, which is same-site but not same-origin", async () => {
    expect(await passes({ "Sec-Fetch-Site": "same-site" })).toBe(false);
  });

  it("rejects an opaque origin, which is not ours either", async () => {
    // Sandboxed iframes and cross-origin redirect chains send `Origin: null`.
    expect(await passes({ Origin: "null" })).toBe(false);
  });

  it("rejects a look-alike host that only prefixes ours", async () => {
    expect(await passes({ Origin: `${APP_ORIGIN}.evil.test` })).toBe(false);
    expect(await passes({ Referer: `${APP_ORIGIN}.evil.test/projects` })).toBe(
      false,
    );
  });

  it("allows our own origin", async () => {
    expect(await passes({ Origin: APP_ORIGIN })).toBe(true);
    expect(await passes({ "Sec-Fetch-Site": "same-origin" })).toBe(true);
    expect(await passes({ Referer: `${APP_ORIGIN}/projects` })).toBe(true);
  });

  it("allows a request that carries no Origin, Referer or Sec-Fetch-Site", async () => {
    // No cross-site page can produce a request that omits all three, so
    // absent is not a CSRF signal.
    expect(await passes({})).toBe(true);
  });

  it("compares against the forwarded origin behind a TLS proxy", async () => {
    // Self-hosted (Dockerfile.selfhost): the browser sends the public https
    // origin while the app sees plain http on an internal port. Comparing the
    // raw request origin would reject every server function call.
    expect(
      await passes(
        {
          Origin: "https://seo.example.com",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "seo.example.com",
        },
        { url: `http://localhost:3000${SERVER_FN_PATH}` },
      ),
    ).toBe(true);
  });

  it("ignores forwarded headers on an already-public https request", async () => {
    expect(
      await passes({
        Origin: "https://evil.test",
        "x-forwarded-proto": "https",
        "x-forwarded-host": "evil.test",
      }),
    ).toBe(false);
  });

  it("leaves page and API-route requests alone, MCP included", async () => {
    expect(
      await passes(
        { Origin: "https://claude.ai" },
        { url: `${APP_ORIGIN}/mcp`, handlerType: "router" },
      ),
    ).toBe(true);
  });
});
