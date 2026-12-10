import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readPages, readSite } from "@/server/features/onboarding/scrape";

describe("readSite SSRF guard", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("blocks a metadata/private host without fetching it", async () => {
    const result = await readSite("169.254.169.254");

    expect(result.blocked).toBe(true);
    expect(result.pages).toEqual([]);
    // The blocked host must be rejected before any outbound page fetch.
    expect(fetch).not.toHaveBeenCalled();
  });

  it("blocks localhost-style targets", async () => {
    const result = await readSite("localhost:3000");

    expect(result.blocked).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("readPages SSRF guard", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("skips private/metadata URLs without fetching them", async () => {
    const result = await readPages([
      "http://169.254.169.254/latest/meta-data/",
      "http://localhost:3000/admin",
    ]);

    expect(result.blocked).toBe(true);
    expect(result.pages).toEqual([]);
    // Every URL is validated before any outbound fetch.
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns blocked for an empty URL list without fetching", async () => {
    const result = await readPages([]);

    expect(result.blocked).toBe(true);
    expect(result.pages).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("readSite sitemap discovery", () => {
  function stubSite(bodies: Record<string, string>) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string) => {
        const body = bodies[input];
        // Unlisted URLs, including the DNS-over-HTTPS lookups the SSRF guard
        // makes, answer 404: the guard reads that as "no records", not blocked.
        if (body === undefined) return new Response(null, { status: 404 });
        return new Response(body, { status: 200 });
      }),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads pages listed in a sitemap index's same-site child sitemaps", async () => {
    stubSite({
      "https://example.com/": "<title>Home</title>Example homepage",
      "https://example.com/sitemap.xml": `<sitemapindex>
        <sitemap><loc>https://example.com.evil.test/sitemap.xml</loc></sitemap>
        <sitemap><loc>https://example.com/page-sitemap.xml</loc></sitemap>
      </sitemapindex>`,
      "https://example.com/page-sitemap.xml":
        "<urlset><url><loc>https://example.com/pricing</loc></url></urlset>",
      "https://example.com/pricing": "Example pricing",
    });

    const result = await readSite("example.com");

    expect(result.pages.map((page) => page.url)).toEqual([
      "https://example.com/",
      "https://example.com/pricing",
    ]);
    expect(fetch).not.toHaveBeenCalledWith(
      "https://example.com.evil.test/sitemap.xml",
      expect.anything(),
    );
  });
});
