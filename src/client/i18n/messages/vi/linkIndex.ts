import type { linkIndex as en } from "../en/linkIndex";

// Free backlinks and domain overview (Common Crawl web graph + CrUX popularity).
export const linkIndex: Record<keyof typeof en, string> = {
  "linkIndex.view.label": "Nguồn dữ liệu",
  "linkIndex.view.free": "Dữ liệu miễn phí",
  "linkIndex.view.paid": "DataForSEO",
  "linkIndex.backlinks.subtitle":
    "Những website đang trỏ liên kết về một tên miền, lấy từ kho dữ liệu web mở. Không cần API key.",
  "linkIndex.backlinks.emptyTitle":
    "Xem ai đang trỏ liên kết về website của bạn",
  "linkIndex.backlinks.empty":
    "Nhập tên miền của bạn để xem ai đang trỏ liên kết về. Thêm đối thủ để tìm những website trỏ về họ mà chưa trỏ về bạn.",
  "linkIndex.backlinks.submit": "Kiểm tra liên kết",
  "linkIndex.domain.subtitle":
    "Tên miền mạnh đến đâu và đông người xem đến đâu, đặt cạnh đối thủ. Không cần API key.",
  "linkIndex.domain.emptyTitle": "Xem một tên miền hoặc so sánh vài tên miền",
  "linkIndex.domain.empty":
    "Nhập một tên miền, hoặc nhiều tên miền cách nhau bằng dấu phẩy, để so sánh độ uy tín, số tên miền trỏ về và độ phổ biến.",
  "linkIndex.domain.submit": "So sánh",
  "linkIndex.domain.compareTitle": "Bảng so sánh",
  "linkIndex.domain.notFound":
    "Không thấy liên kết nào trong đợt thu thập này. Website mới hoặc nhỏ thường chưa có trong dữ liệu.",
  "linkIndex.domain.topLinks": "Tên miền mạnh nhất trỏ về {domain}",
  "linkIndex.domain.allLinks": "Xem mọi tên miền trỏ về",
  "linkIndex.form.domain": "Tên miền của bạn",
  "linkIndex.form.domainExample": "example.com",
  "linkIndex.form.competitor": "Tên miền đối thủ",
  "linkIndex.form.competitorExample": "doithu.com",
  "linkIndex.form.domainsExample": "example.com, doithu.com",
  "linkIndex.form.domains":
    "Tối đa {max, number} tên miền, cách nhau bằng dấu phẩy",
  "linkIndex.form.invalid": "Hãy nhập tên miền hợp lệ, ví dụ example.com.",
  "linkIndex.form.tooMany": "Chỉ nhập tối đa {max, number} tên miền.",
  "linkIndex.loading": "Đang đọc dữ liệu liên kết…",
  "linkIndex.error": "Không đọc được dữ liệu liên kết.",
  "linkIndex.unavailable":
    "Hiện không truy cập được kho dữ liệu liên kết miễn phí. Hãy thử lại sau. Nếu bạn quản trị máy chủ này, hãy kiểm tra LINK_INDEX_URL.",
  "linkIndex.notFoundTitle":
    "Không thấy liên kết nào trỏ về {domain} trong đợt thu thập này",
  "linkIndex.notFoundBody":
    "Dữ liệu chỉ là một phần của web nên website mới hoặc nhỏ thường bị thiếu.",
  "linkIndex.notFound":
    "Không thấy liên kết nào trỏ về {domain} trong đợt thu thập này. Dữ liệu chỉ là một phần của web nên website mới hoặc nhỏ thường bị thiếu.",
  "linkIndex.source":
    "Liên kết: <commoncrawl>Common Crawl</commoncrawl> {period}, {domains, number} tên miền. Độ phổ biến: <crux>Chrome UX Report</crux>. Dữ liệu chỉ là một phần của web nên số thật cao hơn. Dữ liệu cho biết tên miền nào trỏ về tên miền nào, không có trang cụ thể, anchor text hay nofollow.",
  "linkIndex.linkingDomains": "Tên miền trỏ về",
  "linkIndex.authority": "Độ uy tín",
  "linkIndex.rank": "Hạng thế giới theo liên kết",
  "linkIndex.previous": "Kỳ trước",
  "linkIndex.changeNote":
    "So với đợt thu thập {period}. Mỗi đợt ghé các trang khác nhau nên một website bình thường chênh khoảng 1/5 số tên miền trỏ về. Hãy mở trang đó kiểm tra trước khi kết luận là liên kết mới hay đã mất.",
  "linkIndex.capped":
    "Danh sách gồm {max, number} tên miền trỏ về mạnh nhất. Con số tổng tính tất cả.",
  "linkIndex.gapNote":
    "{competitor} có {count, plural, other {# tên miền trỏ về}}. Danh sách cơ hội gồm những tên miền chưa trỏ về bạn.",
  "linkIndex.gapUnavailable":
    "Tên miền của bạn có nhiều tên miền trỏ về hơn mức dữ liệu liệt kê, nên không thể so sánh chính xác với đối thủ.",
  "linkIndex.list.linking": "Tên miền trỏ về",
  "linkIndex.list.gained": "Chỉ có ở kỳ mới",
  "linkIndex.list.lost": "Chỉ có ở kỳ trước",
  "linkIndex.list.gap": "Cơ hội từ đối thủ",
  "linkIndex.column.domain": "Tên miền",
  "linkIndex.filter": "Lọc tên miền",
  "linkIndex.noRows": "Không có tên miền nào.",
  "linkIndex.lookup": "Xem liên kết trỏ về {domain}",
  "linkIndex.open": "Mở {domain}",
  "linkIndex.export": "Xuất CSV",
  "linkIndex.popularity.world": "Phổ biến toàn cầu",
  "linkIndex.popularity.countries": "Phổ biến theo quốc gia",
  "linkIndex.popularity.top": "Top {bucket, number}",
  "linkIndex.popularity.topIn": "Top {bucket, number} tại {country}",
  "linkIndex.popularity.more": "và {count, plural, other {# quốc gia khác}}",
  "linkIndex.popularity.note":
    "Độ phổ biến dựa trên lượt truy cập thật từ Chrome: Top 10.000 nghĩa là website nằm trong 10.000 website được xem nhiều nhất. Dấu gạch nghĩa là nằm ngoài các danh sách được công bố.",
  "linkIndex.audit.free":
    "<link>Xem miễn phí các tên miền trỏ về</link>, không cần DataForSEO.",
};
