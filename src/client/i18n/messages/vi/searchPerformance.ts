import type { searchPerformance as en } from "../en/searchPerformance";

// Search Performance page: connect states, totals, striking-distance and breakdown tables, export.
// Terminology follows the shipped GSC copy in report-email-copy.ts (same
// domain: Search Console clicks/impressions/CTR/position), not the generic
// rank-tracking vocabulary — "Vị trí TB" for a period-average GSC position vs.
// "thứ hạng" for a single keyword's live SERP rank are different metrics that
// already have different established translations in this codebase.
export const searchPerformance: Record<keyof typeof en, string> = {
  "searchPerf.title": "Hiệu suất tìm kiếm",
  "searchPerf.subtitle":
    "Xem lượt nhấp, lượt hiển thị, CTR và vị trí tìm kiếm của site bạn trên Google Search Console.",
  "searchPerf.strikingDistanceIntro":
    "Tìm các từ khóa trong tầm với — những truy vấn đang xếp hạng ngay sát top đầu trang 1, nơi chỉ cần cải thiện thứ hạng một chút là có thể giành thêm nhiều lượt nhấp mới. Kết nối Search Console để xem các từ khóa này.",
  "searchPerf.tab.striking": "Từ khóa trong tầm với",
  "searchPerf.tab.queries": "Truy vấn",
  "searchPerf.tab.pages": "Trang",
  "searchPerf.tab.drops": "Mục giảm",
  "searchPerf.drops.cause": "Thay đổi",
  "searchPerf.drops.cause.gone": "Không còn hiển thị",
  "searchPerf.drops.cause.ranking": "Tụt vị trí",
  "searchPerf.drops.cause.demand": "Hiển thị ít hơn",
  "searchPerf.drops.cause.ctr": "Ít được nhấp hơn",
  "searchPerf.drops.showQueries": "Xem truy vấn",
  "searchPerf.drops.lost": "Lượt nhấp mất",
  "searchPerf.drops.empty.title": "Không có mục nào giảm",
  "searchPerf.drops.empty":
    "Từ {start} đến {end}, không mục nào mất lượt nhấp nhiều hơn mức dao động bình thường so với {prevStart} đến {prevEnd}.",
  "searchPerf.drops.explanation":
    "Từ {start} đến {end}, so với {prevStart} đến {prevEnd}. Chỉ liệt kê mức giảm lớn hơn dao động bình thường, mục giảm nhiều nhất ở trên.",
  "searchPerf.trend.title": "{metric} theo ngày",
  "searchPerf.trend.current": "Kỳ này",
  "searchPerf.trend.previous": "Kỳ trước",
  "searchPerf.trend.pick": "Hiện {metric} trên biểu đồ",
  "searchPerf.filter.device": "Bộ lọc thiết bị",
  "searchPerf.filter.allDevices": "Tất cả thiết bị",
  "searchPerf.filter.country": "Bộ lọc quốc gia",
  "searchPerf.filter.allCountries": "Tất cả quốc gia",
  "searchPerf.filter.dateRange": "Khoảng thời gian",
  "searchPerf.range.last7Days": "7 ngày qua",
  "searchPerf.range.last28Days": "28 ngày qua",
  "searchPerf.range.last3Months": "3 tháng qua",
  "searchPerf.filter.scope": "Phạm vi hiệu suất",
  "searchPerf.scope.overall": "Tổng thể",
  "searchPerf.scope.generativeAi": "Tìm kiếm AI",
  "searchPerf.scope.generativeAi.notice":
    "Hiệu suất tìm kiếm AI gồm AI Overviews, AI Mode và các tính năng đủ điều kiện trong Discover. Phạm vi này dùng được với Tìm kiếm web, Tìm kiếm web đa phương thức và Discover; Google không cung cấp dữ liệu truy vấn hoặc vị trí trung bình.",
  "searchPerf.device.desktop": "Desktop",
  "searchPerf.device.mobile": "Mobile",
  "searchPerf.device.tablet": "Tablet",
  "searchPerf.filter.searchType": "Loại tìm kiếm",
  "searchPerf.searchType.web": "Tìm kiếm web",
  "searchPerf.searchType.webMultimodal": "Tìm kiếm web đa phương thức",
  "searchPerf.searchType.discover": "Discover",
  "searchPerf.searchType.googleNews": "Google Tin tức",
  "searchPerf.filter.brand": "Bộ lọc thương hiệu",
  "searchPerf.filter.allQueries": "Tất cả truy vấn",
  "searchPerf.brand.branded": "Có thương hiệu",
  "searchPerf.brand.nonBranded": "Không có thương hiệu",
  "searchPerf.filter.brandQueryConflict":
    "Google không thể tách truy vấn theo thương hiệu khi đang có bộ lọc truy vấn. Hãy xóa bộ lọc truy vấn để dùng bộ lọc này.",
  "searchPerf.textFilter.toggle": "Bộ lọc",
  "searchPerf.textFilter.page": "URL trang",
  "searchPerf.textFilter.pageMatch": "Cách khớp trang",
  "searchPerf.textFilter.pagePlaceholder": "URL hoặc thư mục con",
  "searchPerf.textFilter.query": "Truy vấn",
  "searchPerf.textFilter.queryMatch": "Cách khớp truy vấn",
  "searchPerf.textFilter.queryPlaceholder": "Cụm từ tìm kiếm",
  "searchPerf.textFilter.contains": "Chứa",
  "searchPerf.textFilter.equals": "Khớp chính xác",
  "searchPerf.textFilter.help":
    "Kết quả phải thỏa tất cả bộ lọc. “Chứa” không phân biệt chữ hoa, chữ thường và khớp ở bất kỳ vị trí nào, kể cả thư mục con. “Khớp chính xác” so sánh toàn bộ URL hoặc truy vấn, có phân biệt chữ hoa, chữ thường.",
  "searchPerf.textFilter.clear": "Xóa",
  "searchPerf.textFilter.apply": "Áp dụng bộ lọc",
  "searchPerf.export.toSheets": "Xuất ra Sheets",
  "searchPerf.export.downloadCsv": "Tải CSV",
  "searchPerf.export.failed": "Xuất dữ liệu thất bại",
  "searchPerf.tableLoading": "Đang tải…",
  "searchPerf.metric.query": "Truy vấn",
  "searchPerf.metric.page": "Trang",
  "searchPerf.metric.clicks": "Lượt nhấp",
  "searchPerf.metric.impressions": "Lượt hiển thị",
  "searchPerf.metric.ctr": "CTR",
  "searchPerf.metric.avgPosition": "Vị trí TB",
  "searchPerf.totals.deltaTitle": "so với {prevStart} đến {prevEnd}",
  "searchPerf.dimensionTable.empty":
    "Chưa có dữ liệu cho kỳ này. Search Console chốt số liệu chậm hai đến ba ngày.",
  "searchPerf.striking.empty":
    "Không có từ khóa nào trong tầm với ở kỳ này. Đây là các truy vấn đang xếp hạng ở vị trí 5 đến 20 — nơi một cải thiện thứ hạng có nhiều khả năng nhất để tăng lượt truy cập.",
  "searchPerf.striking.emptyRange":
    "Không có truy vấn nào trong khoảng vị trí này ở kỳ này. Hãy chọn khoảng rộng hơn để xem thêm.",
  "searchPerf.striking.explanation":
    "{max, select, none {Các truy vấn có trang tốt nhất xếp hạng từ vị trí {min} trở xuống} other {Các truy vấn có trang tốt nhất xếp hạng ở vị trí {min} đến {max}}}, xếp theo lượt hiển thị. Cải thiện trang được liệt kê để nâng thứ hạng các truy vấn này.",
  "searchPerf.striking.capped":
    "Đang hiển thị {count, number} truy vấn có nhiều lượt hiển thị nhất.",
  "searchPerf.position.label": "Khoảng vị trí",
  "searchPerf.position.range": "Vị trí {min}–{max}",
  "searchPerf.position.from": "Vị trí {min}+",
  "searchPerf.position.custom": "Tùy chỉnh",
  "searchPerf.position.min": "Từ",
  "searchPerf.position.max": "Đến",
  "searchPerf.position.noMax": "Không giới hạn",
  "searchPerf.position.apply": "Áp dụng",
  "searchPerf.position.invalid":
    "Vị trí bắt đầu từ 1 và giá trị Từ không được lớn hơn Đến.",
  "searchPerf.striking.copySuccess":
    "{count, plural, other {Đã sao chép # từ khóa}}",
  "searchPerf.striking.copyError": "Không thể sao chép vào clipboard",
  "searchPerf.striking.saveSuccess":
    "{count, plural, other {Đã lưu # từ khóa}}",
  "searchPerf.striking.saveError": "Không thể lưu từ khóa",
  "searchPerf.striking.copyKeywords": "Sao chép từ khóa",
  "searchPerf.striking.saveAsKeywords": "Lưu thành từ khóa",
  "searchPerf.striking.selectedLabel": "{count, plural, other {truy vấn}}",
  "searchPerf.trackRankings.button": "Theo dõi thứ hạng",
  "searchPerf.trackRankings.menuTitle": "Thêm vào bộ theo dõi thứ hạng",
  "searchPerf.trackRankings.loading": "Đang tải các bộ theo dõi thứ hạng…",
  "searchPerf.trackRankings.setUp": "Thiết lập theo dõi thứ hạng trước",
  "searchPerf.trackRankings.success":
    "{added, plural, other {Đã thêm # từ khóa mới để theo dõi}}{skipped, plural, =0 {} other { (bỏ qua #: đã được theo dõi, quá dài hoặc vượt giới hạn)}}",
  "searchPerf.trackRankings.error":
    "Không thể thêm từ khóa vào theo dõi thứ hạng",
  "searchPerf.apiDisabled":
    "Search Console API chưa được bật trong dự án Google Cloud đứng sau tính năng đăng nhập Google của bản triển khai này. Hãy bật API đó rồi tải lại trang.",
};
