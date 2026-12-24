// Search Performance page: connect states, totals, striking-distance and breakdown tables, export.
export const searchPerformance = {
  "searchPerf.title": "Search Performance",
  "searchPerf.subtitle":
    "See your site's clicks, impressions, CTR, and position from Google Search Console.",
  // The page's most important sentence: what "striking distance" means and why it matters.
  "searchPerf.strikingDistanceIntro":
    "Find your striking-distance keywords — queries ranking just off the top of page one, where a small improvement can win the most new clicks. Connect Search Console to see them.",
  "searchPerf.tab.striking": "Striking distance",
  "searchPerf.tab.queries": "Queries",
  "searchPerf.tab.pages": "Pages",
  "searchPerf.tab.drops": "Drops",
  "searchPerf.drops.cause": "What changed",
  "searchPerf.drops.cause.gone": "No longer shown",
  "searchPerf.drops.cause.ranking": "Lower position",
  "searchPerf.drops.cause.demand": "Shown less often",
  "searchPerf.drops.cause.ctr": "Clicked less often",
  "searchPerf.drops.showQueries": "See its queries",
  "searchPerf.drops.lost": "Lost clicks",
  "searchPerf.drops.empty.title": "Nothing dropped",
  "searchPerf.drops.empty":
    "Between {start} and {end}, nothing lost clearly more clicks than normal ups and downs explain, compared with {prevStart} to {prevEnd}.",
  "searchPerf.drops.explanation":
    "{start} to {end}, compared with {prevStart} to {prevEnd}. Only losses larger than normal ups and downs are listed, biggest first.",
  "searchPerf.trend.title": "{metric} per day",
  "searchPerf.trend.current": "This period",
  "searchPerf.trend.previous": "Period before",
  "searchPerf.trend.pick": "Show {metric} on the chart",
  "searchPerf.filter.device": "Device filter",
  "searchPerf.filter.allDevices": "All devices",
  "searchPerf.filter.country": "Country filter",
  "searchPerf.filter.allCountries": "All countries",
  "searchPerf.filter.dateRange": "Date range",
  "searchPerf.filter.scope": "Performance scope",
  "searchPerf.scope.overall": "Overall",
  "searchPerf.scope.generativeAi": "AI search",
  "searchPerf.scope.generativeAi.notice":
    "AI search performance covers AI Overviews, AI Mode, and eligible Discover features. Available for Web, Web multimodal, and Discover; Google does not provide query breakdowns or average position for this scope.",
  "searchPerf.range.last7Days": "Last 7 days",
  "searchPerf.range.last28Days": "Last 28 days",
  "searchPerf.range.last3Months": "Last 3 months",
  "searchPerf.device.desktop": "Desktop",
  "searchPerf.device.mobile": "Mobile",
  "searchPerf.device.tablet": "Tablet",
  // Discover, Google News, and Web multimodal do not provide query rows.
  "searchPerf.filter.searchType": "Search type",
  "searchPerf.searchType.web": "Web search",
  "searchPerf.searchType.webMultimodal": "Web multimodal",
  "searchPerf.searchType.discover": "Discover",
  "searchPerf.searchType.googleNews": "Google News",
  // Google's own branded / non-branded split of web queries.
  "searchPerf.filter.brand": "Branded filter",
  "searchPerf.filter.allQueries": "All queries",
  "searchPerf.brand.branded": "Branded",
  "searchPerf.brand.nonBranded": "Non-branded",
  "searchPerf.filter.brandQueryConflict":
    "Google can't split queries by brand while a query filter is set. Clear the query filter to use this.",
  // Page / query text filters panel.
  "searchPerf.textFilter.toggle": "Filters",
  "searchPerf.textFilter.page": "Page URL",
  "searchPerf.textFilter.pageMatch": "Page match",
  "searchPerf.textFilter.pagePlaceholder": "URL or subfolder",
  "searchPerf.textFilter.query": "Query",
  "searchPerf.textFilter.queryMatch": "Query match",
  "searchPerf.textFilter.queryPlaceholder": "Search term",
  "searchPerf.textFilter.contains": "Contains",
  "searchPerf.textFilter.equals": "Exactly matches",
  "searchPerf.textFilter.help":
    "All filters must match. Contains ignores case and matches text anywhere, including a subfolder. Exactly matches compares the full URL or query, including case.",
  "searchPerf.textFilter.clear": "Clear",
  "searchPerf.textFilter.apply": "Apply filters",
  "searchPerf.export.toSheets": "Export to Sheets",
  "searchPerf.export.downloadCsv": "Download CSV",
  "searchPerf.export.failed": "Export failed",
  "searchPerf.tableLoading": "Loading…",
  // Shared metric/column labels: reused across the totals cards and both the
  // breakdown-table and striking-distance-table column headers so "Clicks"
  // is never translated twice.
  "searchPerf.metric.query": "Query",
  "searchPerf.metric.page": "Page",
  "searchPerf.metric.clicks": "Clicks",
  "searchPerf.metric.impressions": "Impressions",
  "searchPerf.metric.ctr": "CTR",
  "searchPerf.metric.avgPosition": "Avg position",
  "searchPerf.totals.deltaTitle": "vs {prevStart} to {prevEnd}",
  "searchPerf.dimensionTable.empty":
    "No data for this period yet. Search Console data trails by two to three days.",
  "searchPerf.striking.empty":
    "No striking-distance queries in this period. These are queries ranking at positions 5 to 20, where an improvement is most likely to move traffic.",
  "searchPerf.striking.emptyRange":
    "No queries in this position range for this period. Choose a wider range to see more.",
  "searchPerf.striking.explanation":
    "{max, select, none {Queries whose best page ranks at position {min} or lower down} other {Queries whose best page ranks at positions {min} to {max}}}, sorted by impressions. Improve the listed page to move them up.",
  "searchPerf.striking.capped":
    "Showing the {count, number} queries with the most impressions.",
  // Position band picker above the striking-distance table.
  "searchPerf.position.label": "Position range",
  "searchPerf.position.range": "Position {min}–{max}",
  "searchPerf.position.from": "Position {min}+",
  "searchPerf.position.custom": "Custom range",
  "searchPerf.position.min": "From",
  "searchPerf.position.max": "To",
  "searchPerf.position.noMax": "No limit",
  "searchPerf.position.apply": "Apply",
  "searchPerf.position.invalid":
    "Positions start at 1, and From can't be higher than To.",
  "searchPerf.striking.copySuccess":
    "{count, plural, one {Copied # keyword} other {Copied # keywords}}",
  "searchPerf.striking.copyError": "Couldn't copy to clipboard",
  "searchPerf.striking.saveSuccess":
    "{count, plural, one {Saved # keyword} other {Saved # keywords}}",
  "searchPerf.striking.saveError": "Could not save keywords",
  "searchPerf.striking.copyKeywords": "Copy keywords",
  "searchPerf.striking.saveAsKeywords": "Save as keywords",
  "searchPerf.striking.selectedLabel":
    "{count, plural, one {query} other {queries}}",
  // Striking distance bulk action: add the selected queries to a rank tracker.
  "searchPerf.trackRankings.button": "Track rankings",
  "searchPerf.trackRankings.menuTitle": "Add to rank tracker",
  "searchPerf.trackRankings.loading": "Loading rank trackers…",
  "searchPerf.trackRankings.setUp": "Set up rank tracking first",
  "searchPerf.trackRankings.success":
    "{added, plural, one {Tracking # new keyword} other {Tracking # new keywords}}{skipped, plural, =0 {} other { (# already tracked, too long, or over the limit)}}",
  "searchPerf.trackRankings.error": "Couldn't add keywords to rank tracking",
  // Shown instead of the connect card: an operator setup fault that
  // reconnecting can't fix.
  "searchPerf.apiDisabled":
    "The Search Console API isn't enabled in the Google Cloud project behind this deployment's Google sign-in. Enable it there, then reload.",
} as const;
