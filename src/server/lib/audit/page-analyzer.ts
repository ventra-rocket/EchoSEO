/**
 * HTML page analyzer using cheerio.
 *
 * Extracts SEO-relevant data from a page's HTML:
 * title, meta description, headings, images, links, canonical, OG tags,
 * structured data, robots meta, word count, hreflang.
 */
import * as cheerio from "cheerio";
import type { CheerioAPI } from "cheerio";
import { normalizeUrl, isSameOrigin } from "./url-utils";
import { detectMixedContent } from "./mixed-content";
import { headingText, visibleText } from "./text-extract";
import type { PageAnalysis } from "./types";

/**
 * Chinese, Japanese, Thai, Lao, Khmer and Burmese are written without spaces
 * between words, so a whitespace split counts a whole paragraph as one word and
 * flags every such page as thin content. Tokens in those scripts take their
 * words from `Intl.Segmenter`; every other token still counts as one word, so
 * counts for space-separated languages (Vietnamese included) are unchanged.
 */
const SPACELESS_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const wordSegmenter = new Intl.Segmenter(undefined, { granularity: "word" });

function countWords(text: string): number {
  let count = 0;
  for (const token of text.split(" ")) {
    if (!token) continue;
    if (!SPACELESS_SCRIPT.test(token)) {
      count += 1;
      continue;
    }
    for (const segment of wordSegmenter.segment(token)) {
      if (segment.isWordLike) count += 1;
    }
  }
  return count;
}

/**
 * Analyze an HTML string and extract all SEO-relevant data.
 */
export function analyzeHtml(
  html: string,
  pageUrl: string,
  statusCode: number,
  responseTimeMs: number,
  redirectUrl: string | null = null,
): PageAnalysis {
  return analyzeDocument(
    cheerio.load(html),
    pageUrl,
    statusCode,
    responseTimeMs,
    redirectUrl,
  );
}

/**
 * Same analysis over an already-loaded cheerio root, for callers that walk the
 * same document more than once — building the DOM twice costs more than every
 * other stage of a check combined. Read-only, so callers may share one root
 * across passes in any order.
 */
export function analyzeDocument(
  $: CheerioAPI,
  pageUrl: string,
  statusCode: number,
  responseTimeMs: number,
  redirectUrl: string | null = null,
): PageAnalysis {
  // `<title>` is parsed as raw text, so it holds no element boundary that would
  // need separating — unlike the headings below. See `text-extract.ts`.
  const title = $("title").first().text().trim();

  // HTML meta names are ASCII case-insensitive — `name="Description"` and
  // `NAME="ROBOTS"` are valid — but a CSS attribute selector matches values
  // case-sensitively unless told otherwise.
  const metaDescription =
    $('meta[name="description" i]').first().attr("content")?.trim() ?? "";

  const canonical = $('link[rel="canonical"]').first().attr("href") ?? null;

  const robotsMeta = $('meta[name="robots" i]').first().attr("content") ?? null;

  // --- Open Graph ---
  const ogTitle =
    $('meta[property="og:title"]').first().attr("content") ?? null;
  const ogDescription =
    $('meta[property="og:description"]').first().attr("content") ?? null;
  const ogImage =
    $('meta[property="og:image"]').first().attr("content") ?? null;

  // --- Headings ---
  const h1s: string[] = [];
  $("h1").each((_, el) => {
    h1s.push(headingText(el));
  });

  const headingOrder: number[] = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const tag =
      "tagName" in el && typeof el.tagName === "string"
        ? el.tagName.toLowerCase()
        : null;
    if (tag) {
      const level = parseInt(tag.charAt(1), 10);
      if (!isNaN(level)) headingOrder.push(level);
    }
  });

  // --- Word count (visible text in body) ---
  // `visibleText` skips script/style/noscript/svg as it walks, so the body needs
  // no defensive clone — cloning a 118 KB DOM cost more than the whole analysis.
  const body = $("body").get(0);
  const bodyText = body ? visibleText(body) : "";
  const wordCount = bodyText ? countWords(bodyText) : 0;

  const images: Array<{ src: string | null; alt: string | null }> = [];
  $("img").each((_, el) => {
    images.push({
      src: $(el).attr("src") ?? null,
      alt: $(el).attr("alt") ?? null,
    });
  });

  // --- Links ---
  const internalLinks: string[] = [];
  const externalLinks: string[] = [];

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;

    // Skip javascript:, mailto:, tel:, #anchors
    if (/^(javascript:|mailto:|tel:|#)/.test(href)) return;

    const resolved = normalizeUrl(href, pageUrl);
    if (!resolved) return;

    if (isSameOrigin(resolved, pageUrl)) {
      internalLinks.push(resolved);
    } else {
      externalLinks.push(resolved);
    }
  });

  // --- Structured data (JSON-LD) ---
  let hasStructuredData = false;
  $('script[type="application/ld+json"]').each(() => {
    hasStructuredData = true;
  });

  const hreflangTags: string[] = [];
  $('link[rel="alternate"][hreflang]').each((_, el) => {
    const hreflang = $(el).attr("hreflang");
    if (hreflang) hreflangTags.push(hreflang);
  });

  return {
    url: pageUrl,
    statusCode,
    redirectUrl,
    responseTimeMs,
    title,
    metaDescription,
    canonical,
    robotsMeta,
    ogTitle,
    ogDescription,
    ogImage,
    h1s,
    headingOrder,
    wordCount,
    images,
    internalLinks,
    externalLinks,
    hasStructuredData,
    hreflangTags,
    hasMixedContent: detectMixedContent($, pageUrl),
  };
}
