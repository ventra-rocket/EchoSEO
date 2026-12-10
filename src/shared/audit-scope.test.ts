import { describe, expect, it } from "vitest";
import {
  buildCrawlScopeFilter,
  classifySitemapForPathPrefix,
  excludePathsSchema,
  extractAuditPathPrefix,
  findExcludingPath,
  isUrlWithinPathPrefix,
} from "./audit-scope";

describe("subfolder scope", () => {
  it("reads the prefix from a URL or bare host/path, without a trailing slash", () => {
    expect(extractAuditPathPrefix("example.com/blog/")).toBe("/blog");
    expect(extractAuditPathPrefix("https://example.com/")).toBeNull();
  });

  it("matches on segment boundaries", () => {
    expect(
      isUrlWithinPathPrefix("https://a.com/lincoln/about", "/lincoln"),
    ).toBe(true);
    expect(isUrlWithinPathPrefix("https://a.com/lincoln", "/lincoln")).toBe(
      true,
    );
    expect(
      isUrlWithinPathPrefix("https://a.com/lincoln-newark", "/lincoln"),
    ).toBe(false);
  });

  it("tells sitemaps that can list the folder from sibling ones", () => {
    expect(
      classifySitemapForPathPrefix("https://a.com/sitemap.xml", "/blog"),
    ).toBe("ancestor");
    expect(
      classifySitemapForPathPrefix(
        "https://a.com/blog/post-sitemap.xml",
        "/blog",
      ),
    ).toBe("inside");
    expect(
      classifySitemapForPathPrefix("https://a.com/shop/sitemap.xml", "/blog"),
    ).toBe("outside");
  });
});

describe("excluded paths", () => {
  it("matches like a robots.txt Disallow rule", () => {
    const patterns = ["/tag/", "/*?sort=", "/*.pdf$"];
    expect(findExcludingPath(patterns, "https://a.com/tag/seo")).toBe("/tag/");
    expect(findExcludingPath(patterns, "https://a.com/shop?sort=asc")).toBe(
      "/*?sort=",
    );
    expect(findExcludingPath(patterns, "https://a.com/files/a.pdf")).toBe(
      "/*.pdf$",
    );
    expect(
      findExcludingPath(patterns, "https://a.com/files/a.pdf?v=2"),
    ).toBeUndefined();
    expect(
      findExcludingPath(patterns, "https://a.com/blog/tag"),
    ).toBeUndefined();
  });

  it("rejects patterns that cannot be a path", () => {
    expect(excludePathsSchema.safeParse(["blog/"]).success).toBe(false);
    expect(excludePathsSchema.safeParse(["/a b"]).success).toBe(false);
    expect(excludePathsSchema.safeParse([" /blog/ "]).data).toEqual(["/blog/"]);
  });
});

describe("buildCrawlScopeFilter", () => {
  it("is null for a whole-host crawl and combines both rules otherwise", () => {
    expect(buildCrawlScopeFilter({})).toBeNull();
    const inScope = buildCrawlScopeFilter({
      pathPrefix: "/blog",
      excludePaths: ["/blog/tag/"],
    });
    expect(inScope?.("https://a.com/blog/post")).toBe(true);
    expect(inScope?.("https://a.com/blog/tag/x")).toBe(false);
    expect(inScope?.("https://a.com/shop")).toBe(false);
  });
});

describe("non-ASCII paths", () => {
  const url = "https://a.com/tin-t%E1%BB%A9c/bai-viet";

  it("excludes a Vietnamese path whether the pattern is typed decoded or encoded", () => {
    expect(findExcludingPath(["/tin-tức/"], url)).toBe("/tin-tức/");
    expect(findExcludingPath(["/tin-t%E1%BB%A9c/"], url)).toBe(
      "/tin-t%E1%BB%A9c/",
    );
    expect(findExcludingPath(["/tin-tức/"], "https://a.com/tin-tuc/")).toBe(
      undefined,
    );
  });

  it("keeps a Vietnamese subfolder in scope and reads the prefix as typed", () => {
    expect(extractAuditPathPrefix("a.com/tin-tức/")).toBe("/tin-tức");
    expect(isUrlWithinPathPrefix(url, "/tin-tức")).toBe(true);
    expect(isUrlWithinPathPrefix(url, "/tin-t%E1%BB%A9c")).toBe(true);
    expect(
      classifySitemapForPathPrefix(
        "https://a.com/tin-t%E1%BB%A9c/sitemap.xml",
        "/tin-tức",
      ),
    ).toBe("inside");
  });

  it("does not decode an encoded slash into a path separator", () => {
    expect(findExcludingPath(["/a/b"], "https://a.com/a%2Fb")).toBeUndefined();
  });
});
