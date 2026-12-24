import type { audit as en } from "@/client/i18n/messages/en/audit";

// Audit — results, issues and competitors (src/client/features/audit/**).
export const audit: Record<keyof typeof en, string> = {
  // Audit — results (src/client/features/audit/results/**)
  "audit.results.tab.pages": "Trang",
  "audit.results.tab.performance": "Hiệu năng",
  "audit.results.tab.allIssues": "Lỗi",
  "audit.results.tab.search": "Tìm kiếm",
  "audit.results.noticeDetails": "Lý do và ý nghĩa",
  "audit.results.health.title": "Điểm sức khỏe",
  "audit.results.health.scoreLabel": "Điểm sức khỏe {score} trên 100",
  "audit.results.health.scoreBody":
    "{clean, number}/{crawled, number} trang đã crawl không có lỗi nghiêm trọng hoặc lỗi mức cao.",
  "audit.results.health.issuesFound":
    "{count, plural, =0 {Không có lỗi nào} other {Tìm thấy # lỗi}}",
  "audit.results.health.fixFirst": "Sửa những lỗi này trước",
  "audit.results.health.seeAll": "{count, plural, other {Xem cả # lỗi}}",

  "audit.results.search.consoleTitle": "Search Console",
  "audit.results.search.consoleTag": "Dữ liệu Google của chính bạn, miễn phí",
  "audit.results.search.referringDomainsTitle": "Tên miền trỏ về",
  "audit.results.search.referringDomainsTag":
    "Từ nhà cung cấp dữ liệu, tốn credit",

  "audit.results.truncatedNotice.title":
    "Lần crawl này dừng lại ở {limit} trang.",
  "audit.results.truncatedNotice.body":
    "Website của bạn có nhiều hơn thế, nên phần này chỉ gồm {limit} trang được crawl tới đầu tiên từ {startUrl}. Mọi số liệu hiển thị đều là đo thực tế; phần còn thiếu là phần còn lại của site, không phải một kết quả sạch cho phần đó.",
  "audit.results.truncatedNotice.note":
    "Kiểm tra trang mồ côi và độ phủ sitemap bị tắt khi crawl không đầy đủ: một trang tưởng như không có liên kết trỏ tới có thể chỉ đơn giản là chưa được crawl tới.",

  "audit.results.scopeNotice.subfolder":
    "Lần kiểm tra này chỉ crawl các trang nằm dưới {path}/.",
  "audit.results.scopeNotice.excluded": "Đã bỏ qua các URL khớp với: {paths}.",
  "audit.results.scopeNotice.note":
    "Kiểm tra trang mồ côi bị tắt khi crawl giới hạn phạm vi: liên kết từ các trang nằm ngoài phạm vi chưa bao giờ được đọc.",

  "audit.results.throttledNotice.title":
    "{count, plural, other {# trang}} không được đọc do trang web đã giới hạn tốc độ của lần crawl này.",
  "audit.results.throttledNotice.body":
    "Những trang đó trả về <mono>429 Too Many Requests</mono>. Mã này phản ánh tốc độ chúng tôi gửi yêu cầu, không phải lỗi của trang. Chúng không được tính vào số trang lỗi và mọi kiểm tra on-page, và nằm trong bộ lọc trạng thái <em>Giới hạn tốc độ</em>.",
  "audit.results.throttledNotice.note":
    "Trình crawl sẽ tự giảm tốc độ và thử lại khi gặp tình huống này. Nếu vẫn liên tục xảy ra, hãy cho phép trình crawl của chúng tôi trong quy tắc giới hạn tốc độ của site để lần kiểm tra có thể phủ toàn bộ site.",

  "audit.results.stats.pagesCrawled": "Trang đã crawl",
  "audit.results.stats.totalUrls": "Tổng số URL",
  "audit.results.stats.lighthouseTests": "Lượt kiểm tra Lighthouse",
  "audit.results.stats.avgResponse": "Phản hồi trung bình",
  "audit.results.stats.avgLighthousePerf": "Hiệu năng trung bình",
  "audit.results.stats.avgLighthouseSeo": "SEO trung bình",
  "audit.results.stats.avgLighthouseA11y": "Truy cập trung bình",
  "audit.results.stats.lighthouseFailed":
    "{count, plural, other {# lượt thất bại}}",

  "audit.results.columns.url": "URL",
  "audit.results.columns.status": "Trạng thái",
  "audit.results.columns.title": "Tiêu đề",
  "audit.results.columns.h1": "H1",
  "audit.results.columns.words": "Số từ",
  "audit.results.columns.images": "Hình ảnh",
  "audit.results.columns.speed": "Tốc độ",
  "audit.results.columns.device": "Thiết bị",
  "audit.results.columns.perf": "Perf",
  "audit.results.columns.a11y": "A11y",
  "audit.results.columns.seo": "SEO",
  "audit.results.columns.lcp": "LCP",
  "audit.results.columns.cls": "CLS",
  "audit.results.columns.inp": "INP",
  "audit.results.columns.ttfb": "TTFB",
  "audit.results.columns.issues": "Lỗi",

  "audit.results.pagesTable.missingTitle": "Thiếu",
  "audit.results.pagesTable.emptyFiltered": "Không có trang nào khớp bộ lọc.",
  "audit.results.pagesTable.loadError": "Không tải được trang kết quả này.",
  "audit.results.export.failed": "Xuất dữ liệu thất bại. Vui lòng thử lại.",

  "audit.results.performanceTable.failed": "Lỗi",
  "audit.results.performanceTable.ok": "OK",
  "audit.results.performanceTable.defaultFailureMessage":
    "Lighthouse không trả về điểm ở hạng mục nào",
  "audit.results.performanceTable.viewIssues": "Xem lỗi",
  "audit.results.performanceTable.emptyFiltered":
    "Không có kết quả hiệu năng nào khớp bộ lọc.",

  "audit.results.export.sheets": "Xuất ra Sheets",
  "audit.results.export.csv": "CSV",
  "audit.results.export.json": "JSON",
  "audit.results.export.trigger": "Xuất",

  "audit.results.filters.search": "Tìm kiếm",
  "audit.results.filters.searchPlaceholderPages": "URL, tiêu đề, meta",
  "audit.results.filters.searchPlaceholderUrl": "URL",
  "audit.results.filters.status": "Trạng thái",
  "audit.results.filters.altText": "Alt text",
  "audit.results.filters.words": "Số từ",
  "audit.results.filters.speedMs": "Tốc độ (ms)",
  "audit.results.filters.device": "Thiết bị",
  "audit.results.filters.maxLcpS": "LCP tối đa (s)",
  "audit.results.filters.perf": "Perf",
  "audit.results.filters.seo": "SEO",

  "audit.results.filters.option.all": "Tất cả",
  "audit.results.filters.option.status2xx": "2xx",
  "audit.results.filters.option.status3xx": "3xx",
  "audit.results.filters.option.status4xx5xx": "4xx/5xx",
  "audit.results.filters.option.throttled": "Giới hạn tốc độ",
  "audit.results.filters.option.missing": "Không có",
  "audit.results.filters.option.missingAlt": "Thiếu alt",
  "audit.results.filters.option.noMissingAlt": "Không thiếu alt",
  "audit.results.filters.option.desktop": "Desktop",
  "audit.results.filters.option.mobile": "Mobile",
  "audit.results.filters.option.perfOk": "OK",
  "audit.results.filters.option.perfFailed": "Lỗi",

  "audit.results.filters.toggleTitle": "Bật/tắt bộ lọc",
  "audit.results.filters.toggleLabel": "Bộ lọc",
  "audit.results.filters.resultCount": "{result}/{total}",
  "audit.results.filters.refineResults": "Tinh chỉnh kết quả",
  "audit.results.filters.activeCount": "{count} đang áp dụng",
  "audit.results.filters.clearAll": "Xóa hết",
  "audit.results.filters.min": "Từ",
  "audit.results.filters.max": "Đến",

  // Audit — issues (src/client/features/audit/issues/**)
  "audit.issues.group.indexability": "Khả năng lập chỉ mục",
  "audit.issues.group.links": "Liên kết",
  "audit.issues.group.redirects": "Chuyển hướng",
  "audit.issues.group.content": "Nội dung",
  "audit.issues.group.sitemaps": "Sitemap",
  "audit.issues.group.structuredData": "Dữ liệu có cấu trúc",
  "audit.issues.group.performance": "Hiệu năng",
  "audit.issues.group.aiGeo": "AI / GEO",
  "audit.issues.severity.critical": "Nghiêm trọng",
  "audit.issues.severity.high": "Cao",
  "audit.issues.severity.low": "Thấp",

  "audit.issues.uncoveredNote":
    "Lần kiểm tra này chưa bao gồm: chuỗi chuyển hướng (crawl chỉ lưu URL cuối cùng), dữ liệu có cấu trúc (mới có hướng dẫn, chưa có phép kiểm tra), và kiểm tra AI/GEO (cần robots.txt và llms.txt mà lần crawl này không tải).",

  "audit.issues.loadError": "Không thể tải danh sách lỗi cho lần kiểm tra này.",

  "audit.issues.notMaterialized.waitingTitle":
    "Đang tổng hợp lỗi cho lần crawl này…",
  "audit.issues.notMaterialized.failedTitle":
    "Phân tích lỗi chưa hoàn tất cho lần crawl này.",
  "audit.issues.notMaterialized.waitingBody":
    "Các trang đã crawl xong; các kiểm tra biến chúng thành danh sách lỗi sẽ chạy ngay sau đó. Mục này sẽ tự cập nhật.",
  "audit.issues.notMaterialized.failedBody":
    "Các trang đã được crawl, nhưng các kiểm tra biến chúng thành danh sách lỗi đã không hoàn tất. Đây không phải là kết quả sạch. Hãy chạy lại kiểm tra để có kết quả.",

  "audit.issues.none.title": "Không tìm thấy lỗi nào.",
  "audit.issues.none.body":
    "Mọi kiểm tra mà audit này chạy đều đạt trên toàn bộ trang đã crawl.",

  "audit.issues.groupList.emptyFiltered": "Không có lỗi nào khớp bộ lọc.",
  "audit.issues.groupList.summary":
    "{issueCount, plural, other {# lỗi}} · {urlCount, plural, other {# URL}}",
  "audit.issues.groupList.urlCount": "{count, plural, other {# URL}}",
  "audit.issues.groupList.newSinceBaseline": "Mới so với lần crawl trước",
  "audit.issues.groupList.resolvedSinceBaseline":
    "Đã xử lý so với lần crawl trước",
  "audit.issues.groupList.allGroups": "Tất cả nhóm",
  "audit.issues.groupList.severity": "Mức độ",
  "audit.issues.groupList.group": "Nhóm lỗi",
  "audit.issues.groupList.anySeverity": "Tất cả",

  "audit.issues.detail.affectedCount":
    "{count, plural, other {# URL bị ảnh hưởng}}",
  "audit.issues.detail.loadError": "Không thể tải danh sách URL bị ảnh hưởng.",
  "audit.issues.detail.howToFixIt": "Cách khắc phục",
  "audit.issues.detail.googleDocumentation": "Tài liệu của Google",
  "audit.issues.detail.sourceLastChecked":
    "Nguồn được kiểm tra lần cuối {date}",
  "audit.issues.detail.englishFallback": "(hướng dẫn hiển thị bằng tiếng Anh)",
  "audit.issues.detail.pageOf": "Trang {page}/{pageCount}",
  "audit.issues.detail.previous": "Trước",
  "audit.issues.detail.next": "Sau",

  "audit.issues.evidence.hideEvidence": "Ẩn bằng chứng",
  "audit.issues.evidence.showEvidence": "Xem ảnh chụp bằng chứng",
  "audit.issues.evidence.statusFail": "Không đạt",
  "audit.issues.evidence.statusWarn": "Cảnh báo",

  "audit.issues.screenshot.loading": "Đang tải bằng chứng…",
  "audit.issues.screenshot.loadError": "Không thể tải bằng chứng cho URL này.",
  "audit.issues.screenshot.alt": "Ảnh chụp render của {url}",
  "audit.issues.screenshot.caption":
    "Render từ trang trực tiếp qua PageSpeed · chụp lúc {date}",
  "audit.issues.screenshot.unavailable":
    "Không có ảnh chụp cho URL này vì lần kiểm tra này không crawl nó như một trang HTML.",
  "audit.issues.screenshot.renderFailed":
    "Lần thử gần nhất không render được trang này.",
  "audit.issues.screenshot.tryAgain": "Thử lại",
  "audit.issues.screenshot.captureEvidence": "Chụp bằng chứng",
  "audit.issues.screenshot.noneCaptured":
    "Không thể chụp bằng chứng cho URL này.",
  "audit.issues.screenshot.notCapturedYet":
    "Chưa có bằng chứng nào được chụp cho URL này.",
  "audit.issues.screenshot.captureFailedDefault": "Không thể chụp bằng chứng",

  "audit.issues.ai.priorityNow": "Nên làm ngay",
  "audit.issues.ai.prioritySoon": "Nên làm sớm",
  "audit.issues.ai.priorityLater": "Có thể chờ",
  "audit.issues.ai.explainCta": "Giải thích cho site này",
  "audit.issues.ai.commentaryTitle": "Nhận xét từ AI",
  "audit.issues.ai.hide": "Ẩn",
  "audit.issues.ai.disclaimer":
    "Được viết bởi mô hình ngôn ngữ để tóm tắt các bước ở trên. Các bước khắc phục và đoạn trích dẫn đến từ tài liệu của Google; ghi chú này thì không.",

  // Audit — competitors (src/client/features/audit/competitors/**)
  "audit.competitors.card.title": "Đối thủ cạnh tranh",
  "audit.competitors.card.description":
    "Nhập tối đa {max} tên miền. Mỗi trang của bạn được ghép với một trang của họ và kiểm tra theo cùng bộ quy tắc.",
  "audit.competitors.card.loading": "Đang tải danh sách đối thủ",
  "audit.competitors.card.remove": "Xóa {host}",
  "audit.competitors.card.limitReached":
    "Tối đa ba đối thủ, vì mỗi đối thủ là thêm một lần crawl trang của họ. Hãy xóa bớt một để so sánh với tên miền khác.",
  "audit.competitors.card.domainPlaceholder": "competitor.com",
  "audit.competitors.card.namePlaceholder": "Tên (không bắt buộc)",
  "audit.competitors.card.add": "Thêm",
  "audit.competitors.card.addedToast": "Đang so sánh với {host}.",
  "audit.competitors.card.addErrorDefault": "Không thể thêm đối thủ đó.",
  "audit.competitors.card.removedToast": "Đã xóa đối thủ.",
  "audit.competitors.card.removeErrorDefault": "Không thể xóa đối thủ đó.",

  "audit.competitors.table.notMeasuredTitle": "Chưa đo cho trang này",
  "audit.competitors.table.notMeasuredLabel": "Chưa đo",
  "audit.competitors.table.passesLabel": "Đạt",
  "audit.competitors.table.warningLabel": "Cảnh báo",
  "audit.competitors.table.failsLabel": "Không đạt",
  "audit.competitors.table.loading": "Đang tải bảng so sánh",
  "audit.competitors.table.title": "So sánh từng trang",
  "audit.competitors.table.description":
    "Hai bên được kiểm tra theo cùng mười một quy tắc. Không so sánh tốc độ, sitemap và trang mồ côi.",
  "audit.competitors.table.runComparison": "Chạy so sánh",
  "audit.competitors.table.compareToastSuccess":
    "Đã so sánh với {count, plural, other {# đối thủ}}.",
  "audit.competitors.table.compareErrorDefault": "Không thể chạy so sánh.",
  "audit.competitors.table.pairingSaved":
    "Đã lưu ghép cặp. Chạy lại so sánh để chấm điểm.",
  "audit.competitors.table.saveUrlErrorDefault": "Không thể lưu URL đó.",
  "audit.competitors.table.noPagePairs":
    "Chưa có cặp trang nào. Chạy so sánh để ghép trang của bạn với trang của họ.",
  "audit.competitors.table.vs": "vs",
  "audit.competitors.table.pairedByHandBadge": "Ghép thủ công",
  "audit.competitors.table.matchPercent": "Khớp {percent}%",
  "audit.competitors.table.notScoredForPair": "Chưa có điểm nào cho cặp này.",
  "audit.competitors.table.notComparedYet": "Chưa được so sánh.",
  "audit.competitors.table.columnRule": "Quy tắc",
  "audit.competitors.table.columnYou": "Bạn",
  "audit.competitors.table.columnThem": "Họ",
  "audit.competitors.table.behind": "Kém hơn",
  "audit.competitors.table.ahead": "Tốt hơn",
  "audit.competitors.table.behindCount": "Kém {count, number}",
  "audit.competitors.table.aheadCount": "Hơn {count, number}",
  "audit.competitors.table.savePairing": "Lưu ghép cặp",
  "audit.competitors.table.cancel": "Hủy",
  "audit.competitors.table.pairDifferentPage": "Ghép với trang khác",
  "audit.competitors.table.unpairedSummary":
    "{count, plural, other {# trang của bạn chưa có trang tương ứng trên {host}}}",
  "audit.competitors.table.mustBeUrlOn": "Phải là URL thuộc {host}",
  "audit.competitors.table.pairByHand": "Ghép thủ công",
};
