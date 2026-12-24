import type { keywordResearch as en } from "../en/keywordResearch";

// Keyword Research page: search bar, filters, results tables, pagination, empty and loading states.
export const keywordResearch: Record<keyof typeof en, string> = {
  // Page shell (KeywordResearchPage.tsx)
  "keywordResearch.page.title": "Nghiên cứu từ khóa",
  "keywordResearch.page.subtitle":
    "Xem có bao nhiêu người tìm một từ khóa, khó lên top đến đâu và họ còn tìm gì khác.",
  "keywordResearch.page.recentSearches": "Tìm kiếm gần đây",
  "keywordResearch.page.error.goToBilling": "Đến trang Thanh toán",
  "keywordResearch.page.saveDialog.title":
    "Lưu {count, plural, other {# từ khóa}}?",
  "keywordResearch.page.saveDialog.body":
    "Từ khóa sẽ nằm trong mục Từ khóa đã lưu của dự án này.",
  "keywordResearch.page.saveDialog.confirm": "Lưu",

  // Search bar (KeywordResearchSearchBar.tsx)
  "keywordResearch.searchBar.keywordPlaceholder":
    "Nhập từ khóa, mỗi dòng một từ, hoặc mẫu như cách * cho chó",
  "keywordResearch.searchBar.keywordLabel": "Từ khóa",
  "keywordResearch.searchBar.modeLabel": "Nguồn từ khóa liên quan",
  "keywordResearch.searchBar.resultLimitLabel": "Số kết quả",
  "keywordResearch.searchBar.resultLimitOption":
    "{count, plural, other {# kết quả}}",
  "keywordResearch.searchBar.submit": "Tìm kiếm",
  "keywordResearch.searchBar.clickstreamLabel":
    "Tách lượng tìm của từ khóa gần giống",
  "keywordResearch.searchBar.clickstreamTooltip":
    "Google gộp chung một lượng tìm kiếm cho các từ khóa tương tự (vd: 'seo tool' và 'seo tools'). Bật tùy chọn này để ước tính lượng tìm kiếm riêng cho từng từ khóa. Tốn gấp 2 lần tín dụng.",
  "keywordResearch.searchBar.googleAdsNotice":
    "Dữ liệu từ khóa của quốc gia này lấy từ Google Ads: có lượng tìm kiếm, CPC và xu hướng, nhưng không có độ khó và ý định tìm kiếm.",
  "keywordResearch.searchBar.groupKeywords": "Gộp từ khóa gần giống",

  // Search mode (KeywordResearchSearchBar.tsx select) — the same source labels
  // back KeywordResearchResults' "Source: {source} fallback." note, since
  // both read the same KeywordSource/ResearchSource union.
  "keywordResearch.mode.auto": "Nguồn tự động",
  "keywordResearch.mode.related": "Từ khóa liên quan",
  "keywordResearch.mode.suggestions": "Gợi ý",
  "keywordResearch.mode.ideas": "Ý tưởng",
  "keywordResearch.mode.googleAds": "Google Ads",
  "keywordResearch.mode.blended": "Gợi ý + ý tưởng",

  // Filter panel (KeywordResearchFilters.tsx) and the table when nothing matches it.
  "keywordResearch.filters.min": "Tối thiểu",
  "keywordResearch.filters.max": "Tối đa",
  "keywordResearch.filters.includeLabel": "Có chứa",
  "keywordResearch.filters.includePlaceholder": "audit, checker, template",
  "keywordResearch.filters.excludeLabel": "Không chứa",
  "keywordResearch.filters.excludePlaceholder": "jobs, salary, course",
  "keywordResearch.filters.searchVolume": "Lượng tìm kiếm",
  "keywordResearch.filters.cpcUsd": "CPC (USD)",
  "keywordResearch.filters.difficulty": "Độ khó",
  "keywordResearch.filters.emptyResults":
    "Không có từ khóa nào khớp với bộ lọc hiện tại của bạn.",
  "keywordResearch.filters.clearFilters": "Xóa bộ lọc",

  // Results table columns (KeywordResearchTable.tsx)
  "keywordResearch.table.column.keyword": "Từ khóa",
  "keywordResearch.table.column.volume": "Lượng tìm kiếm",
  "keywordResearch.table.column.cpc": "CPC",
  "keywordResearch.table.column.cpcHelp":
    "Chi phí mỗi lượt nhấp tính bằng USD.",
  "keywordResearch.table.column.competition": "Cạnh tranh",
  "keywordResearch.table.column.competitionHelp":
    "Mức độ cạnh tranh quảng cáo tìm kiếm trả phí từ Google Ads (0-1): giá trị càng cao nghĩa là càng nhiều nhà quảng cáo đặt giá thầu.",
  "keywordResearch.table.column.difficulty": "Độ khó",
  "keywordResearch.table.column.difficultyHelp":
    "Độ khó xếp hạng tự nhiên (0-100): giá trị càng cao thì càng khó lọt vào top 10 của Google.",
  "keywordResearch.table.column.intent": "Ý định",

  // Results: keyword overview, table card and Google results
  // (KeywordResearchResults.tsx, KeywordOverviewPanel.tsx, KeywordResultsCard.tsx)
  "keywordResearch.results.serpHeading": "Kết quả Google",
  "keywordResearch.results.exportCsv": "Xuất CSV",
  "keywordResearch.results.filtersButton": "Bộ lọc",
  "keywordResearch.results.trendHeading": "Xu hướng tìm kiếm",
  "keywordResearch.results.trendRange": "{start} - {end}",
  "keywordResearch.results.partial":
    "Kết quả có thể chưa đầy đủ vì một nguồn dữ liệu từ khóa phản hồi quá lâu.",
  "keywordResearch.results.approximateMatch":
    'Không có kết quả khớp chính xác cho "<b>{keyword}</b>". Đang hiển thị các từ khóa liên quan gần nhất thay vào đó.',
  "keywordResearch.results.approximateMatchSource":
    " Nguồn thay thế: {source}.",
  "keywordResearch.results.filteredOfTotal":
    "{filtered, number}/{total, plural, other {# từ khóa}}",
  "keywordResearch.results.count": "{count, plural, other {# từ khóa}}",
  "keywordResearch.results.tabKeywords": "Từ khóa ({count, number})",

  // Empty state (KeywordResearchEmptyState.tsx)
  "keywordResearch.emptyState.noResults.heading":
    "Chưa đủ dữ liệu từ khóa cho truy vấn này",
  "keywordResearch.emptyState.noResults.body":
    'Chúng tôi không tìm thấy cơ hội từ khóa nào cho "<b>{keyword}</b>" tại <b>{location}</b>.',
  "keywordResearch.emptyState.noResults.unknownLocation": "khu vực này",
  "keywordResearch.emptyState.history.removeSearch":
    "Xóa tìm kiếm gần đây cho {keyword}",
  "keywordResearch.emptyState.history.getStarted":
    "Nhập một từ khóa để bắt đầu",
  "keywordResearch.emptyState.history.getStartedBody":
    "Tìm kiếm bất kỳ từ khóa nào để xem lượng tìm kiếm, độ khó, CPC và các ý tưởng từ khóa liên quan.",
};
