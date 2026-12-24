/**
 * Spotting a results page Google made up for an automated search.
 *
 * Since September 2026 Google answers part of automated searches with a page
 * that looks normal, reports success, and lists the wrong websites. Real result
 * pages change slowly, so a page that shares too few sites with the earlier
 * checks of the same keyword and device is not trusted on its own.
 */

/**
 * Below this many sites a list says nothing about the page. DataForSEO stops
 * reading once it finds the tracked site, so short lists are normal.
 */
export const MIN_DOMAINS_TO_COMPARE = 5;

function sharesHalf(
  a: ReadonlyArray<string>,
  b: ReadonlyArray<string>,
): boolean {
  const inB = new Set(b);
  const shared = a.filter((domain) => inB.has(domain)).length;
  return shared * 2 >= Math.min(a.length, b.length);
}

/**
 * Whether a read's sites match none of the earlier lists it can be compared
 * with. The caller passes the latest trusted list and the latest suspect one:
 * matching the suspect list means the page really changed and stayed that way,
 * so a lasting change is accepted at the next check. With nothing to compare,
 * the answer is "cannot tell", which is not suspicious.
 */
export function isSuspiciousSerp(
  domains: ReadonlyArray<string>,
  earlier: ReadonlyArray<ReadonlyArray<string>>,
): boolean {
  if (domains.length < MIN_DOMAINS_TO_COMPARE) return false;
  const comparable = earlier.filter(
    (list) => list.length >= MIN_DOMAINS_TO_COMPARE,
  );
  return (
    comparable.length > 0 &&
    !comparable.some((list) => sharesHalf(domains, list))
  );
}

/** Reads a snapshot column that stores a JSON array of strings. */
export function parseStoredStrings(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch {
    // ignore
  }
  return [];
}
