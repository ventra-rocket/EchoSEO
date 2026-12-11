/**
 * What part of a site an audit crawls: the whole host, or one subfolder of it,
 * minus any paths the launch excluded.
 *
 * Shared because the launch form validates the same patterns the server
 * enforces, and a pattern the form accepted but the server refused (or the
 * reverse) would surface as an unexplained launch error.
 */
import { z } from "zod";

// ─── Subfolder scope ────────────────────────────────────────────────────────

export const AUDIT_CRAWL_SCOPES = ["domain", "subfolder"] as const;

export type AuditCrawlScope = (typeof AUDIT_CRAWL_SCOPES)[number];

export const auditCrawlScopeSchema = z.enum(AUDIT_CRAWL_SCOPES);

function parseAuditUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    return new URL(withScheme);
  } catch {
    return null;
  }
}

/**
 * The readable form of a URL path, so `/tin-tức/` typed in the form and the
 * `/tin-t%E1%BB%A9c/` a parsed URL carries compare equal. `decodeURI` leaves
 * reserved escapes (`%2F`, `%3F`) encoded, so decoding cannot invent a path
 * separator or a query; a malformed escape falls back to the raw string.
 */
function decodePath(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

/**
 * The subfolder a URL names, without its trailing slash — `/blog` for both
 * `example.com/blog` and `https://example.com/blog/`. Null for a root URL,
 * which has no subfolder to stay inside. Decoded, so it reads as typed.
 */
export function extractAuditPathPrefix(input: string): string | null {
  const parsed = parseAuditUrl(input);
  if (!parsed) return null;
  const trimmed = decodePath(parsed.pathname).replace(/\/+$/, "");
  return trimmed === "" ? null : trimmed;
}

/**
 * True when `url`'s path is the prefix itself or below it. Segment-bounded, so
 * `/lincoln` holds `/lincoln/about` but not `/lincoln-newark`.
 */
export function isUrlWithinPathPrefix(
  url: string,
  pathPrefix: string,
): boolean {
  let pathname: string;
  try {
    pathname = decodePath(new URL(url).pathname);
  } catch {
    return false;
  }
  const normalized = decodePath(pathPrefix).replace(/\/+$/, "");
  if (!normalized) return true;
  return pathname === normalized || pathname.startsWith(`${normalized}/`);
}

/**
 * How a sitemap relates to a scoped subfolder, per the Sitemaps protocol's rule
 * that a sitemap at `/a/sitemap.xml` speaks for `/a/*`: one inside the folder
 * or in a directory above it (`/sitemap.xml`) can list its pages, while one in
 * a sibling directory (another microsite on a multisite install) cannot.
 */
export function classifySitemapForPathPrefix(
  sitemapUrl: string,
  pathPrefix: string,
): "inside" | "ancestor" | "outside" {
  let pathname: string;
  try {
    pathname = decodePath(new URL(sitemapUrl).pathname);
  } catch {
    return "outside";
  }
  const normalized = decodePath(pathPrefix).replace(/\/+$/, "");
  if (!normalized) return "inside";
  const scopeDir = `${normalized}/`;
  const sitemapDir = pathname.slice(0, pathname.lastIndexOf("/") + 1) || "/";
  if (sitemapDir.startsWith(scopeDir)) return "inside";
  if (scopeDir.startsWith(sitemapDir)) return "ancestor";
  return "outside";
}

// ─── Excluded paths ─────────────────────────────────────────────────────────

export const MAX_EXCLUDE_PATHS = 20;
const MAX_EXCLUDE_PATH_LENGTH = 200;

/**
 * A pattern is matched against a URL's path and query string from the start,
 * the way a robots.txt `Disallow` rule is: `/blog/` skips everything under
 * /blog/, `*` matches any run of characters, and a trailing `$` pins the end.
 * It must start with `/` or `*` and hold no whitespace.
 */
export function isValidExcludePath(pattern: string): boolean {
  return (
    pattern.length > 0 &&
    pattern.length <= MAX_EXCLUDE_PATH_LENGTH &&
    /^[/*]\S*$/.test(pattern)
  );
}

export const excludePathsSchema = z
  .array(
    z
      .string()
      .trim()
      .refine(isValidExcludePath, {
        error: (issue) =>
          `"${String(issue.input)}" is not a valid path to exclude. Start it with / (for example /blog/), leave out spaces, and keep it under ${MAX_EXCLUDE_PATH_LENGTH} characters.`,
      }),
  )
  .max(MAX_EXCLUDE_PATHS, {
    error: `You can exclude up to ${MAX_EXCLUDE_PATHS} paths.`,
  });

/** One pattern per line, as typed in the launch form. */
export function splitExcludePathsInput(input: string): string[] {
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

// A segment search instead of a regex built from user input: linear in the URL
// length, where a chain of `.*` can backtrack.
function matchesPattern(pattern: string, target: string): boolean {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!target.startsWith(parts[0])) return false;
  let position = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    if (anchored && i === parts.length - 1) {
      return (
        target.length - parts[i].length >= position && target.endsWith(parts[i])
      );
    }
    const found = target.indexOf(parts[i], position);
    if (found === -1) return false;
    position = found + parts[i].length;
  }
  return !anchored || position === target.length;
}

/** The first pattern that excludes this URL, if any. */
export function findExcludingPath(
  patterns: readonly string[],
  url: string,
): string | undefined {
  if (patterns.length === 0) return undefined;
  let target: string;
  try {
    const parsed = new URL(url);
    target = decodePath(parsed.pathname + parsed.search);
  } catch {
    return undefined;
  }
  return patterns.find((pattern) =>
    matchesPattern(decodePath(pattern), target),
  );
}

// ─── Both together ──────────────────────────────────────────────────────────

/**
 * The scope an audit's crawl runs under, as one predicate, or null when the
 * audit covers the whole host — the common case, which then pays nothing per
 * link.
 */
export function buildCrawlScopeFilter(scope: {
  pathPrefix?: string;
  excludePaths?: readonly string[];
}): ((url: string) => boolean) | null {
  const { pathPrefix } = scope;
  const excludePaths = scope.excludePaths ?? [];
  if (!pathPrefix && excludePaths.length === 0) return null;
  return (url) =>
    (!pathPrefix || isUrlWithinPathPrefix(url, pathPrefix)) &&
    findExcludingPath(excludePaths, url) === undefined;
}
