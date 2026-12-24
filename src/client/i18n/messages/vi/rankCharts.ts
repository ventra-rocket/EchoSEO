import type { rankCharts as en } from "../en/rankCharts";

// Rank tracking charts: position distribution, trend chart, history matrix and the per-keyword trend modal.
export const rankCharts: Record<keyof typeof en, string> = {
  "rank.charts.overview.title": "Phân bố thứ hạng",
  "rank.charts.overview.description":
    "Số từ khóa ở mỗi nhóm thứ hạng qua từng lượt kiểm tra",
  "rank.charts.empty.none": "Chưa có lịch sử",
  "rank.charts.empty.noneBody":
    "Chạy một lượt kiểm tra để bắt đầu theo dõi thứ hạng theo thời gian.",
  "rank.charts.empty.one": "Mới có một lượt kiểm tra",
  "rank.charts.empty.oneBody":
    "Xu hướng sẽ hiện ra sau lượt kiểm tra tiếp theo.",
  "rank.charts.stats.label": "Số liệu chính",
  "rank.charts.stats.visibility": "Độ hiển thị",
  "rank.charts.stats.visibilityDetail": "Ước tính theo lượt click",
  "rank.charts.stats.ranking": "Từ khóa có hạng",
  "rank.charts.stats.ofKeywords": "trên {total, number} đang theo dõi",
  "rank.charts.stats.top3": "Trong top 3",
  "rank.charts.stats.top10": "Trong top 10",
  "rank.charts.stats.shareOfKeywords": "{share} số từ khóa",
  "rank.charts.stats.moved": "Tăng / giảm hạng",

  // "Top" is an established untranslated loanword in the shipped VN catalog
  // (e.g. audit.search.signals.top10Header: "rớt khỏi top 10"), so it stays
  // as-is here too. The numeric ranges carry no words to translate.
  "rank.charts.band.top3": "Top 3",
  "rank.charts.band.top4to10": "4–10",
  "rank.charts.band.top11to20": "11–20",
  "rank.charts.band.notRanking": "Ngoài top 20",
  "rank.charts.band.noReliableData": "Không có dữ liệu đáng tin",
  "rank.charts.band.noReliableDataHint":
    "Lượt kiểm tra không nhận được kết quả cho các từ khóa này, hoặc Google trả về trang kết quả bất thường, nên không tính thứ hạng.",

  "rank.charts.trend.axisLabel": "Vị trí trên Google, 1 là tốt nhất",
  "rank.charts.range.label": "Khoảng thời gian",

  "rank.charts.range.thirtyDays": "30 ngày",
  "rank.charts.range.ninetyDays": "90 ngày",
  "rank.charts.range.all": "Tất cả",

  "rank.charts.trendModal.deviceDesktop": "Desktop",
  "rank.charts.trendModal.deviceMobile": "Mobile",
  "rank.charts.trendModal.subtitle":
    "{domain} · {location} · Vị trí theo thời gian",
  "rank.charts.trendModal.checks": "Các lượt kiểm tra",
  "rank.charts.trendModal.copy": "Sao chép",
  "rank.charts.trendModal.exportCsv": "Xuất CSV",
  "rank.charts.trendModal.copiedToast": "Đã sao chép vào clipboard",
  "rank.charts.trendModal.colDate": "Ngày",
  "rank.charts.trendModal.colDateUtc": "Ngày (UTC)",
  "rank.charts.trendModal.colDevice": "Thiết bị",
  "rank.charts.trendModal.colPosition": "Thứ hạng",
  "rank.charts.trendModal.colChangeShort": "Thay đổi",
  "rank.charts.trendModal.colChangeFull": "Thay đổi so với lần trước",
  "rank.charts.trendModal.openOnGoogle": "Mở trên Google",
  "rank.charts.trendModal.openOnGoogleHint":
    "Tìm từ khóa này trên Google với ngôn ngữ và quốc gia đang theo dõi. Kết quả bạn thấy vẫn có thể khác theo thiết bị, tài khoản và thời điểm.",

  "rank.charts.notFound": "Không tìm thấy",
  "rank.charts.notFoundHint":
    "Không có trong kết quả mà lượt kiểm tra nhận về: không có thứ hạng, hoặc kết quả trả về chưa đầy đủ.",
  "rank.charts.notChecked": "Chưa kiểm tra",
  "rank.charts.notCheckedHint":
    "Chưa kiểm tra: lượt này không nhận được kết quả cho từ khóa nên không ghi nhận thứ hạng.",
  "rank.charts.unusualResultsHint":
    "Google trả về trang kết quả bất thường ở lượt này nên thứ hạng không được tính.",
};
