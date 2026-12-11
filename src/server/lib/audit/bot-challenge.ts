/**
 * Whether a response is a bot check standing in for the page we asked for.
 *
 * A challenge is not the page: recording it stores the interstitial's title
 * ("Just a moment...") and word count as the URL's own facts, judges them with
 * the document rules — every challenged URL becomes a duplicate-title,
 * thin-content page — and lets the interstitial's links into the crawl frontier.
 * Like a refusal, it is something we never saw past, so the crawler keeps a
 * placeholder row instead.
 *
 * Not a refusal for pacing purposes: a WAF that challenges every non-browser
 * client answers the same at any rate, so asking again or slowing down only
 * makes the crawl longer.
 */

/**
 * Interstitials that arrive with a 2xx: Cloudflare's ("Just a moment...",
 * "Attention Required! | Cloudflare"), Imunify360's ("One moment, please..."),
 * Brilliant Directories' ("Checking your browser") and SiteGround's sgcaptcha
 * redirect page.
 */
const CHALLENGE_2XX =
  /<title>\s*(?:just a moment\.\.\.|attention required! \| cloudflare|one moment, please\.\.\.|checking your browser)\s*<\/title>|\/\.well-known\/sgcaptcha\//i;

export function isBotChallenge(response: {
  statusCode: number;
  /** The `cf-mitigated` response header, or null when absent. */
  cfMitigated: string | null;
  /** The HTML body when it was read, or null when it was not. */
  html: string | null;
}): boolean {
  // Cloudflare marks a challenge it served with this header whatever the
  // status — a 403 interstitial is still the interstitial.
  if (response.cfMitigated?.toLowerCase() === "challenge") return true;
  // Real pages are not served as 202 Accepted; bot checks are (SiteGround,
  // AWS WAF).
  if (response.statusCode === 202) return true;
  if (response.statusCode < 200 || response.statusCode >= 300) return false;
  return response.html !== null && CHALLENGE_2XX.test(response.html);
}
