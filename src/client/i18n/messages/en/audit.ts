// Audit — results, issues and competitors (src/client/features/audit/**).
export const audit = {
  // Audit — results (src/client/features/audit/results/**)
  "audit.results.tab.pages": "Pages",
  "audit.results.tab.performance": "Performance",
  "audit.results.tab.allIssues": "Issues",
  "audit.results.tab.search": "Search",
  "audit.results.noticeDetails": "Why, and what it means",
  "audit.results.health.title": "Health score",
  "audit.results.health.scoreLabel": "Health score {score} out of 100",
  "audit.results.health.scoreBody":
    "{clean, number} of {crawled, number} crawled pages have no critical or high issue.",
  "audit.results.health.issuesFound":
    "{count, plural, =0 {No issues found} one {# issue found} other {# issues found}}",
  "audit.results.health.fixFirst": "Fix these first",
  "audit.results.health.seeAll":
    "{count, plural, one {See # issue} other {See all # issues}}",

  "audit.results.search.consoleTitle": "Search Console",
  "audit.results.search.consoleTag": "From your own Google data, free",
  "audit.results.search.referringDomainsTitle": "Referring domains",
  "audit.results.search.referringDomainsTag":
    "From a data provider, uses credits",

  "audit.results.truncatedNotice.title": "This crawl stopped at {limit} pages.",
  "audit.results.truncatedNotice.body":
    "Your site has more than that, so this report covers the {limit} pages reached first from {startUrl}. Everything shown is measured; what is missing is the rest of the site, not a clean bill of health for it.",
  "audit.results.truncatedNotice.note":
    "Orphan-page and sitemap-coverage checks are switched off for a partial crawl: a page nothing seems to link to may simply not have been reached.",

  "audit.results.scopeNotice.subfolder":
    "This audit only crawled pages under {path}/.",
  "audit.results.scopeNotice.excluded":
    "This audit skipped URLs matching: {paths}.",
  "audit.results.scopeNotice.note":
    "Orphan-page detection is switched off for a scoped crawl: links from pages outside the scope were never read.",

  "audit.results.throttledNotice.title":
    "{count, plural, one {# page was} other {# pages were}} not read because the site rate-limited this crawl.",
  "audit.results.throttledNotice.body":
    "Those pages answered <mono>429 Too Many Requests</mono>, which is about how fast we asked, not about the pages. They are excluded from the broken-page count and from every on-page check, and are listed under the <em>Throttled</em> status filter.",
  "audit.results.throttledNotice.note":
    "The crawler slows down and retries when this happens. If it keeps recurring, allowing our crawler in the site's rate-limiting rules will let the audit cover the whole site.",

  "audit.results.stats.pagesCrawled": "Pages crawled",
  "audit.results.stats.totalUrls": "URLs found",
  "audit.results.stats.lighthouseTests": "Lighthouse tests",
  "audit.results.stats.avgResponse": "Average response",
  "audit.results.stats.avgLighthousePerf": "Average performance",
  "audit.results.stats.avgLighthouseSeo": "Average SEO",
  "audit.results.stats.avgLighthouseA11y": "Average accessibility",
  "audit.results.stats.lighthouseFailed":
    "{count, plural, one {# test failed} other {# tests failed}}",

  "audit.results.columns.url": "URL",
  "audit.results.columns.status": "Status",
  "audit.results.columns.title": "Title",
  "audit.results.columns.h1": "H1",
  "audit.results.columns.words": "Words",
  "audit.results.columns.images": "Images",
  "audit.results.columns.speed": "Speed",
  "audit.results.columns.device": "Device",
  "audit.results.columns.perf": "Perf",
  "audit.results.columns.a11y": "A11y",
  "audit.results.columns.seo": "SEO",
  "audit.results.columns.lcp": "LCP",
  "audit.results.columns.cls": "CLS",
  "audit.results.columns.inp": "INP",
  "audit.results.columns.ttfb": "TTFB",
  "audit.results.columns.issues": "Issues",

  "audit.results.pagesTable.missingTitle": "Missing",
  "audit.results.pagesTable.emptyFiltered": "No pages match these filters.",
  "audit.results.pagesTable.loadError": "Couldn't load this page of results.",
  "audit.results.export.failed": "Export failed. Please try again.",

  "audit.results.performanceTable.failed": "Failed",
  "audit.results.performanceTable.ok": "OK",
  "audit.results.performanceTable.defaultFailureMessage":
    "Lighthouse returned no category scores",
  "audit.results.performanceTable.viewIssues": "View issues",
  "audit.results.performanceTable.emptyFiltered":
    "No performance results match these filters.",

  "audit.results.export.sheets": "Export to Sheets",
  "audit.results.export.csv": "CSV",
  "audit.results.export.json": "JSON",
  "audit.results.export.trigger": "Export",

  "audit.results.filters.search": "Search",
  "audit.results.filters.searchPlaceholderPages": "URL, title, meta",
  "audit.results.filters.searchPlaceholderUrl": "URL",
  "audit.results.filters.status": "Status",
  "audit.results.filters.altText": "Alt text",
  "audit.results.filters.words": "Words",
  "audit.results.filters.speedMs": "Speed ms",
  "audit.results.filters.device": "Device",
  "audit.results.filters.maxLcpS": "Max LCP s",
  "audit.results.filters.perf": "Perf",
  "audit.results.filters.seo": "SEO",

  "audit.results.filters.option.all": "All",
  "audit.results.filters.option.status2xx": "2xx",
  "audit.results.filters.option.status3xx": "3xx",
  "audit.results.filters.option.status4xx5xx": "4xx/5xx",
  "audit.results.filters.option.throttled": "Throttled",
  "audit.results.filters.option.missing": "Missing",
  "audit.results.filters.option.missingAlt": "Missing alt",
  "audit.results.filters.option.noMissingAlt": "No missing alt",
  "audit.results.filters.option.desktop": "Desktop",
  "audit.results.filters.option.mobile": "Mobile",
  "audit.results.filters.option.perfOk": "OK",
  "audit.results.filters.option.perfFailed": "Failed",

  "audit.results.filters.toggleTitle": "Toggle filters",
  "audit.results.filters.toggleLabel": "Filters",
  "audit.results.filters.resultCount": "{result} of {total}",
  "audit.results.filters.refineResults": "Refine results",
  "audit.results.filters.activeCount": "{count} active",
  "audit.results.filters.clearAll": "Clear all",
  "audit.results.filters.min": "Min",
  "audit.results.filters.max": "Max",

  // Audit — issues (src/client/features/audit/issues/**)
  "audit.issues.group.indexability": "Indexability",
  "audit.issues.group.links": "Links",
  "audit.issues.group.redirects": "Redirects",
  "audit.issues.group.content": "Content",
  "audit.issues.group.sitemaps": "Sitemaps",
  "audit.issues.group.structuredData": "Structured Data",
  "audit.issues.group.performance": "Performance",
  "audit.issues.group.aiGeo": "AI / GEO",
  "audit.issues.severity.critical": "Critical",
  "audit.issues.severity.high": "High",
  "audit.issues.severity.low": "Low",

  "audit.issues.uncoveredNote":
    "Not covered by this audit yet: redirect chains (the crawl stores only the final URL), structured data (the catalog has guidance but no check for it), and AI/GEO checks (they need robots.txt and llms.txt, which this crawl does not fetch).",

  "audit.issues.loadError": "We could not load the issues for this audit.",

  "audit.issues.notMaterialized.waitingTitle":
    "Working out the issues for this crawl…",
  "audit.issues.notMaterialized.failedTitle":
    "Issue analysis hasn't completed for this crawl.",
  "audit.issues.notMaterialized.waitingBody":
    "The pages are crawled; the checks that turn them into a list of issues run just after. This updates on its own.",
  "audit.issues.notMaterialized.failedBody":
    "The pages were crawled, but the checks that turn them into a list of issues did not finish. This is not a clean result. Run the audit again to get one.",

  "audit.issues.none.title": "No issues found.",
  "audit.issues.none.body":
    "Every check this audit runs passed on every crawled page.",

  "audit.issues.groupList.emptyFiltered": "No issues match these filters.",
  "audit.issues.groupList.summary":
    "{issueCount, plural, one {# issue} other {# issues}} · {urlCount, plural, one {# URL} other {# URLs}}",
  "audit.issues.groupList.urlCount":
    "{count, plural, one {# URL} other {# URLs}}",
  "audit.issues.groupList.newSinceBaseline": "New since the earlier crawl",
  "audit.issues.groupList.resolvedSinceBaseline":
    "Resolved since the earlier crawl",
  "audit.issues.groupList.allGroups": "All groups",
  "audit.issues.groupList.severity": "Severity",
  "audit.issues.groupList.group": "Issue group",
  "audit.issues.groupList.anySeverity": "All",

  "audit.issues.detail.affectedCount":
    "{count, plural, one {# affected URL} other {# affected URLs}}",
  "audit.issues.detail.loadError": "We could not load the affected URLs.",
  "audit.issues.detail.howToFixIt": "How to fix it",
  "audit.issues.detail.googleDocumentation": "Google documentation",
  "audit.issues.detail.sourceLastChecked": "Source last checked {date}",
  "audit.issues.detail.englishFallback": "(guidance shown in English)",
  "audit.issues.detail.pageOf": "Page {page} of {pageCount}",
  "audit.issues.detail.previous": "Previous",
  "audit.issues.detail.next": "Next",

  "audit.issues.evidence.hideEvidence": "Hide evidence",
  "audit.issues.evidence.showEvidence": "Show evidence capture",
  "audit.issues.evidence.statusFail": "Fails",
  "audit.issues.evidence.statusWarn": "Warning",

  "audit.issues.screenshot.loading": "Loading evidence…",
  "audit.issues.screenshot.loadError":
    "We could not load the evidence for this URL.",
  "audit.issues.screenshot.alt": "Rendered capture of {url}",
  "audit.issues.screenshot.caption":
    "Rendered from the live page via PageSpeed · captured {date}",
  "audit.issues.screenshot.unavailable":
    "No page capture is available for this URL: it was not crawled as an HTML page in this audit.",
  "audit.issues.screenshot.renderFailed":
    "We could not render this page the last time it was tried.",
  "audit.issues.screenshot.tryAgain": "Try again",
  "audit.issues.screenshot.captureEvidence": "Capture evidence",
  "audit.issues.screenshot.noneCaptured":
    "No evidence could be captured for this URL.",
  "audit.issues.screenshot.notCapturedYet":
    "No evidence has been captured for this URL yet.",
  "audit.issues.screenshot.captureFailedDefault": "Could not capture evidence",

  "audit.issues.ai.priorityNow": "Worth doing now",
  "audit.issues.ai.prioritySoon": "Worth doing soon",
  "audit.issues.ai.priorityLater": "Can wait",
  "audit.issues.ai.explainCta": "Explain for this site",
  "audit.issues.ai.commentaryTitle": "AI commentary",
  "audit.issues.ai.hide": "Hide",
  "audit.issues.ai.disclaimer":
    "Written by a language model to summarize the steps above. The fix steps and the quote are from Google's documentation; this note is not.",

  // Audit — competitors (src/client/features/audit/competitors/**)
  "audit.competitors.card.title": "Competitors",
  "audit.competitors.card.description":
    "Name up to {max} domains. Each of your pages is matched to one of theirs and checked against the same rules.",
  "audit.competitors.card.loading": "Loading competitors",
  "audit.competitors.card.remove": "Remove {host}",
  "audit.competitors.card.limitReached":
    "Three is the limit, because each competitor means crawling their pages too. Remove one to compare against a different domain.",
  "audit.competitors.card.domainPlaceholder": "competitor.com",
  "audit.competitors.card.namePlaceholder": "Name (optional)",
  "audit.competitors.card.add": "Add",
  "audit.competitors.card.addedToast": "Now comparing against {host}.",
  "audit.competitors.card.addErrorDefault": "Could not add that competitor.",
  "audit.competitors.card.removedToast": "Competitor removed.",
  "audit.competitors.card.removeErrorDefault":
    "Could not remove that competitor.",

  "audit.competitors.table.notMeasuredTitle": "Not measured for this page",
  "audit.competitors.table.notMeasuredLabel": "Not measured",
  "audit.competitors.table.passesLabel": "Passes",
  "audit.competitors.table.warningLabel": "Warning",
  "audit.competitors.table.failsLabel": "Fails",
  "audit.competitors.table.loading": "Loading the comparison",
  "audit.competitors.table.title": "Page-by-page comparison",
  "audit.competitors.table.description":
    "Both sides are checked against the same eleven rules. Speed, sitemap and orphan pages are not compared.",
  "audit.competitors.table.runComparison": "Run comparison",
  "audit.competitors.table.compareToastSuccess":
    "Compared against {count, plural, one {# competitor} other {# competitors}}.",
  "audit.competitors.table.compareErrorDefault":
    "Could not run the comparison.",
  "audit.competitors.table.pairingSaved":
    "Pairing saved. Run the comparison again to score it.",
  "audit.competitors.table.saveUrlErrorDefault": "Could not save that URL.",
  "audit.competitors.table.noPagePairs":
    "No page pairs yet. Run the comparison to match your pages against theirs.",
  "audit.competitors.table.vs": "vs",
  "audit.competitors.table.pairedByHandBadge": "Paired by hand",
  "audit.competitors.table.matchPercent": "{percent}% match",
  "audit.competitors.table.notScoredForPair":
    "Nothing was scored for this pair.",
  "audit.competitors.table.notComparedYet": "Not compared yet.",
  "audit.competitors.table.columnRule": "Rule",
  "audit.competitors.table.columnYou": "You",
  "audit.competitors.table.columnThem": "Them",
  "audit.competitors.table.behind": "Behind",
  "audit.competitors.table.ahead": "Ahead",
  "audit.competitors.table.behindCount": "Behind on {count, number}",
  "audit.competitors.table.aheadCount": "Ahead on {count, number}",
  "audit.competitors.table.savePairing": "Save pairing",
  "audit.competitors.table.cancel": "Cancel",
  "audit.competitors.table.pairDifferentPage": "Pair with a different page",
  "audit.competitors.table.unpairedSummary":
    "{count, plural, one {# of your pages has no counterpart on {host}} other {# of your pages have no counterpart on {host}}}",
  "audit.competitors.table.mustBeUrlOn": "Must be a URL on {host}",
  "audit.competitors.table.pairByHand": "Pair by hand",
} as const;
