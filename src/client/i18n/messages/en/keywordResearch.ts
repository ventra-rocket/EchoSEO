// Keyword Research page: search bar, filters, results tables, pagination, empty and loading states.
// One id per literal string avoids five copies of one sentence drifting
// apart; a shared action belongs in `common` instead.
export const keywordResearch = {
  // Page shell (KeywordResearchPage.tsx)
  "keywordResearch.page.title": "Keyword Research",
  "keywordResearch.page.subtitle":
    "See how many people search for a keyword, how hard it is to rank for, and what else they search.",
  "keywordResearch.page.recentSearches": "Recent searches",
  "keywordResearch.page.error.goToBilling": "Go to Billing",
  "keywordResearch.page.saveDialog.title":
    "Save {count, plural, one {# keyword} other {# keywords}}?",
  "keywordResearch.page.saveDialog.body":
    "They go to Saved Keywords in this project.",
  "keywordResearch.page.saveDialog.confirm": "Save",

  // Search bar (KeywordResearchSearchBar.tsx)
  "keywordResearch.searchBar.keywordPlaceholder":
    "Enter keywords, one per line, or a pattern like best * for dogs",
  "keywordResearch.searchBar.keywordLabel": "Keywords",
  "keywordResearch.searchBar.modeLabel": "Where related keywords come from",
  "keywordResearch.searchBar.resultLimitLabel": "Number of results",
  "keywordResearch.searchBar.resultLimitOption":
    "{count, plural, one {# result} other {# results}}",
  "keywordResearch.searchBar.submit": "Search",
  "keywordResearch.searchBar.clickstreamLabel":
    "Separate volumes for similar keywords",
  "keywordResearch.searchBar.clickstreamTooltip":
    "Google reports one combined search volume for similar keywords (e.g. 'seo tool' and 'seo tools'). Turn this on to estimate each keyword's own volume. Costs 2x the credits.",
  "keywordResearch.searchBar.googleAdsNotice":
    "Keyword data for this country comes from Google Ads: you get search volume, CPC and trends, but no difficulty or intent.",
  "keywordResearch.searchBar.groupKeywords": "Group close variants",

  // Search mode (KeywordResearchSearchBar.tsx select) — the same source labels
  // back KeywordResearchResults' "Source: {source} fallback." note, since
  // both read the same KeywordSource/ResearchSource union.
  "keywordResearch.mode.auto": "Automatic source",
  "keywordResearch.mode.related": "Related keywords",
  "keywordResearch.mode.suggestions": "Suggestions",
  "keywordResearch.mode.ideas": "Ideas",
  "keywordResearch.mode.googleAds": "Google Ads",
  "keywordResearch.mode.blended": "Suggestions + ideas",

  // Filter panel (KeywordResearchFilters.tsx) and the table when nothing matches it.
  "keywordResearch.filters.min": "Min",
  "keywordResearch.filters.max": "Max",
  "keywordResearch.filters.includeLabel": "Contains",
  "keywordResearch.filters.includePlaceholder": "audit, checker, template",
  "keywordResearch.filters.excludeLabel": "Does not contain",
  "keywordResearch.filters.excludePlaceholder": "jobs, salary, course",
  "keywordResearch.filters.searchVolume": "Search volume",
  "keywordResearch.filters.cpcUsd": "CPC (USD)",
  "keywordResearch.filters.difficulty": "Difficulty",
  "keywordResearch.filters.emptyResults":
    "No keywords match your current filters.",
  "keywordResearch.filters.clearFilters": "Clear filters",

  // Results table columns (KeywordResearchTable.tsx)
  "keywordResearch.table.column.keyword": "Keyword",
  "keywordResearch.table.column.volume": "Volume",
  "keywordResearch.table.column.cpc": "CPC",
  "keywordResearch.table.column.cpcHelp": "Cost per click in USD.",
  "keywordResearch.table.column.competition": "Comp.",
  "keywordResearch.table.column.competitionHelp":
    "Paid-search competition from Google Ads (0-1): higher means more advertisers bidding.",
  "keywordResearch.table.column.difficulty": "Difficulty",
  "keywordResearch.table.column.difficultyHelp":
    "Organic ranking difficulty (0-100): higher means harder to reach Google's top 10.",
  "keywordResearch.table.column.intent": "Intent",

  // Results: keyword overview, table card and Google results
  // (KeywordResearchResults.tsx, KeywordOverviewPanel.tsx, KeywordResultsCard.tsx)
  "keywordResearch.results.partial":
    "Results may be incomplete because one keyword source timed out.",
  "keywordResearch.results.serpHeading": "Google results",
  "keywordResearch.results.exportCsv": "Export CSV",
  "keywordResearch.results.filtersButton": "Filters",
  "keywordResearch.results.trendHeading": "Search trend",
  "keywordResearch.results.trendRange": "{start} - {end}",
  "keywordResearch.results.approximateMatch":
    'No exact match for "<b>{keyword}</b>". Showing closest related keywords instead.',
  // Leading space: appended directly after `approximateMatch` with no
  // separator in between, same convention as rank.table.searchActuals'
  // truncated-window suffix.
  "keywordResearch.results.approximateMatchSource":
    " Source: {source} fallback.",
  "keywordResearch.results.filteredOfTotal":
    "{filtered, number} of {total, plural, one {# keyword} other {# keywords}}",
  "keywordResearch.results.count":
    "{count, plural, one {# keyword} other {# keywords}}",
  "keywordResearch.results.tabKeywords": "Keywords ({count, number})",

  // Empty state (KeywordResearchEmptyState.tsx)
  "keywordResearch.emptyState.noResults.heading":
    "Not enough keyword data for this query yet",
  "keywordResearch.emptyState.noResults.body":
    'We could not find keyword opportunities for "<b>{keyword}</b>" in <b>{location}</b>.',
  "keywordResearch.emptyState.noResults.unknownLocation": "this location",
  "keywordResearch.emptyState.history.removeSearch":
    "Remove recent search for {keyword}",
  "keywordResearch.emptyState.history.getStarted":
    "Enter a keyword to get started",
  "keywordResearch.emptyState.history.getStartedBody":
    "Search for any keyword to see volume, difficulty, CPC, and related keyword ideas.",
} as const;
