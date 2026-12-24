// Rank tracking charts: position distribution, trend chart, history matrix and the per-keyword trend modal.
export const rankCharts = {
  // Overview — position distribution chart (RankTrackingOverview.tsx)
  "rank.charts.overview.title": "Position distribution",
  "rank.charts.overview.description":
    "Keywords in each position group, check by check",
  "rank.charts.empty.none": "No history yet",
  "rank.charts.empty.noneBody":
    "Run a check to start following positions over time.",
  "rank.charts.empty.one": "One check so far",
  "rank.charts.empty.oneBody": "The trend appears after the next check.",
  "rank.charts.stats.label": "Key numbers",
  "rank.charts.stats.visibility": "Visibility",
  "rank.charts.stats.visibilityDetail": "Estimated share of clicks",
  "rank.charts.stats.ranking": "Keywords found",
  "rank.charts.stats.ofKeywords": "of {total, number} tracked",
  "rank.charts.stats.top3": "In the top 3",
  "rank.charts.stats.top10": "In the top 10",
  "rank.charts.stats.shareOfKeywords": "{share} of keywords",
  "rank.charts.stats.moved": "Moved up / down",

  // Position bands — shared by the distribution legend and its tooltip. Fixed
  // at top 20 server-side (RankTrackingRepository.getConfigTrend), independent
  // of a config's configurable serpDepth used elsewhere in this slice.
  "rank.charts.band.top3": "Top 3",
  "rank.charts.band.top4to10": "4–10",
  "rank.charts.band.top11to20": "11–20",
  "rank.charts.band.notRanking": "Not in top 20",
  // Missing data, not a ranking: the run set out to check these keywords and
  // got no result, or an unusual results page, for them on this device.
  "rank.charts.band.noReliableData": "No reliable data",
  "rank.charts.band.noReliableDataHint":
    "The check got no result for these keywords, or Google returned an unusual results page, so no position is counted.",

  // Trend chart axis (RankTrackingTrendChart.tsx) — shared by the overview
  // distribution chart and the per-keyword modal chart.
  "rank.charts.trend.axisLabel": "Google position, 1 is best",
  "rank.charts.range.label": "Time range",

  // 30d / 90d / All range toggle — shared by the overview chart and the modal.
  "rank.charts.range.thirtyDays": "30 days",
  "rank.charts.range.ninetyDays": "90 days",
  "rank.charts.range.all": "All",

  // History matrix (RankTrackingHistoryMatrix.tsx)

  // Keyword trend modal (KeywordTrendModal.tsx)
  "rank.charts.trendModal.deviceDesktop": "Desktop",
  "rank.charts.trendModal.deviceMobile": "Mobile",
  "rank.charts.trendModal.subtitle":
    "{domain} · {location} · Position over time",
  "rank.charts.trendModal.checks": "Every check",
  "rank.charts.trendModal.copy": "Copy",
  "rank.charts.trendModal.exportCsv": "Export CSV",
  "rank.charts.trendModal.copiedToast": "Copied to clipboard",
  // Column labels shared between the on-screen history table and the CSV
  // export headers (handleCopy/handleExport) — only the change column's
  // wording differs between the compact table (Δ) and the standalone file.
  "rank.charts.trendModal.colDate": "Date",
  // Exported files carry UTC timestamps, so their header says so.
  "rank.charts.trendModal.colDateUtc": "Date (UTC)",
  "rank.charts.trendModal.colDevice": "Device",
  "rank.charts.trendModal.colPosition": "Position",
  "rank.charts.trendModal.colChangeShort": "Change",
  "rank.charts.trendModal.colChangeFull": "Change vs previous",
  "rank.charts.trendModal.openOnGoogle": "Open on Google",
  "rank.charts.trendModal.openOnGoogleHint":
    "Search this keyword on Google with the tracked language and country. Your own results can still differ by device, account and time.",

  // A null position: the domain wasn't in the results the check returned,
  // which can be fewer than the tracker's depth — so not "Not in top N".
  "rank.charts.notFound": "Not found",
  "rank.charts.notFoundHint":
    "Not in the results this check returned: not ranking, or the results came back incomplete.",
  // No result at all for the keyword in that check — says nothing about rank.
  "rank.charts.notChecked": "Not checked",
  "rank.charts.notCheckedHint":
    "Not checked: this check got no result for the keyword, so no position was recorded.",
  // Google sometimes answers automated searches with the wrong websites.
  "rank.charts.unusualResultsHint":
    "Google returned an unusual results page for this check, so its position is not counted.",
} as const;
