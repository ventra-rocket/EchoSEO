import type { searchImprovement as en } from "../en/searchImprovement";

export const searchImprovement: Record<keyof typeof en, string> = {
  "improve.subtitle":
    "Chọn một trang và một truy vấn, xem trang còn thiếu gì, rồi kiểm tra thay đổi có hiệu quả không.",
  "improve.start": "Cải thiện",
  "improve.start.aria": "Cải thiện trang cho truy vấn {query}",
  "improve.add.title": "Thêm trang",
  "improve.add.submit": "Thêm trang",
  "improve.add.error": "Không thêm được trang",
  "improve.field.page": "URL trang",
  "improve.field.pageExample": "https://example.com/trang",
  "improve.field.query": "Truy vấn tìm kiếm",
  "improve.field.queryExample": "Truy vấn mà trang này nên đứng đầu",
  "improve.list.empty.title": "Chưa có trang nào đang cải thiện",
  "improve.list.empty.body":
    "Mở Hiệu suất tìm kiếm và bấm Cải thiện ở truy vấn đang gần top đầu hoặc vừa mất lượt nhấp. Bạn cũng có thể thêm trang ngay tại đây.",
  "improve.list.open": "Cần làm",
  "improve.list.changed": "Đã sửa, đang đo",
  "improve.status.open": "Cần làm",
  "improve.status.changed": "Đã sửa {date}",
  "improve.back": "Tất cả trang",
  "improve.delete": "Bỏ trang này khỏi danh sách",
  "improve.delete.title": "Bỏ khỏi danh sách?",
  "improve.delete.confirm":
    "Phần phân tích, ghi chú và ngày sửa sẽ bị xóa. Trang trên website của bạn không bị ảnh hưởng.",
  "improve.delete.action": "Bỏ trang",
  "improve.save.error": "Không lưu được thay đổi",
  "improve.step.brief": "Đọc phân tích",
  "improve.step.change": "Sửa trang",
  "improve.step.measure": "Đo kết quả",
  "improve.brief.title": "Trang còn thiếu gì",
  "improve.brief.refresh": "Kiểm tra lại",
  "improve.brief.loading":
    "Đang đọc trang, Search Console và gợi ý của Google…",
  "improve.brief.unreachable":
    "Không đọc được trang. Trang có thể chặn truy cập tự động hoặc đang lỗi.",
  "improve.brief.passed": "Đạt {passed}/{total} mục",
  "improve.brief.scoreLabel": "Đạt {passed} trên {total} mục kiểm tra",
  "improve.brief.words": "{count, plural, other {# từ nội dung}}",
  "improve.brief.preview": "Trang có thể hiện trên Google như sau",
  "improve.brief.noTitle": "Chưa có tiêu đề",
  "improve.brief.noDescription":
    "Chưa có mô tả. Google sẽ tự chọn một đoạn trong trang.",
  "improve.brief.gscNotConnected":
    "Kết nối Search Console để xem thêm những truy vấn trang đang bỏ lỡ.",
  "improve.brief.gscUnavailable":
    "Search Console không phản hồi nên thiếu danh sách truy vấn và các trang trùng nhau.",
  "improve.brief.missing.title": "Truy vấn nội dung chưa nhắc tới",
  "improve.brief.missing.body":
    "Google đã hiển thị trang cho các truy vấn này, nhưng nội dung trang chưa có những từ đó.",
  "improve.brief.competing.title": "Trang khác của bạn cho cùng truy vấn",
  "improve.brief.competing.body":
    "Google cũng hiển thị các trang này. Cân nhắc gộp lại hoặc đặt liên kết về trang đang sửa.",
  "improve.brief.questions.title": "Câu hỏi người dùng hay tìm",
  "improve.brief.questions.body":
    "Lấy từ gợi ý của Google. Hãy trả lời những câu hợp với trang.",
  "improve.brief.seen":
    "{impressions, plural, other {# lượt hiển thị}}, vị trí {position, number, ::.0}",
  "improve.check.status": "Trang mở được",
  "improve.check.status.fail": "Google chỉ xếp hạng được trang trả về mã 200.",
  "improve.check.redirect": "Không chuyển hướng",
  "improve.check.redirect.fail":
    "Địa chỉ này chuyển hướng. Hãy cải thiện trang đích, hoặc liên kết thẳng tới đó.",
  "improve.check.noindex": "Cho phép lập chỉ mục",
  "improve.check.noindex.fail":
    "Trang đang yêu cầu Google không lập chỉ mục. Cần gỡ yêu cầu này trước.",
  "improve.check.canonical": "Canonical trỏ về trang này",
  "improve.check.canonical.fail":
    "Trang khai báo một địa chỉ khác là trang chính, nên Google có thể xếp hạng địa chỉ đó.",
  "improve.check.title": "Tiêu đề có truy vấn",
  "improve.check.title.fail":
    "Đưa các từ của truy vấn vào tiêu đề, càng gần đầu càng tốt.",
  "improve.check.h1": "H1 có truy vấn",
  "improve.check.h1.fail":
    "Nêu chủ đề trong tiêu đề chính bằng đúng từ người dùng hay tìm.",
  "improve.check.description": "Mô tả có truy vấn",
  "improve.check.description.fail":
    "Mô tả không làm đổi thứ hạng, nhưng từ trùng khớp sẽ nổi bật và được nhấp nhiều hơn.",
  "improve.check.body": "Nội dung có truy vấn",
  "improve.check.body.fail":
    "Nội dung trang chưa có các từ của truy vấn. Hãy thêm một phần trả lời cho truy vấn này.",
  "improve.check.body.unknown":
    "HTML có quá ít chữ để kết luận. Có thể trang dựng nội dung bằng JavaScript.",
  "improve.check.none": "Chưa có",
  "improve.result.title": "Có hiệu quả không?",
  "improve.result.intro":
    "Khi thay đổi đã lên trang, hãy nhập ngày. EchoSEO sẽ so sánh Search Console trước và sau ngày đó.",
  "improve.result.dateLabel": "Ngày thay đổi lên trang",
  "improve.result.done": "Đánh dấu đã sửa",
  "improve.result.saveDate": "Lưu ngày",
  "improve.result.reopen": "Chuyển lại thành cần làm",
  "improve.result.notConnected":
    "Chưa kết nối Search Console nên chưa đo được kết quả.",
  "improve.result.expired":
    "Search Console không còn dữ liệu của những tuần trước thay đổi này, vì chỉ giữ 16 tháng.",
  "improve.result.waiting":
    "Cần đủ một tuần dữ liệu từ Google. Hãy quay lại vào {date}.",
  "improve.result.before": "Trước",
  "improve.result.after": "Sau",
  "improve.result.notShown": "Không hiển thị",
  "improve.result.row.queryPosition": "Vị trí với truy vấn này",
  "improve.result.row.queryImpressions": "Lượt hiển thị từ truy vấn này",
  "improve.result.row.queryClicks": "Lượt nhấp từ truy vấn này",
  "improve.result.row.pageClicks": "Lượt nhấp vào trang, mọi truy vấn",
  "improve.result.row.restClicks": "Lượt nhấp vào phần còn lại của site",
  "improve.result.caveat":
    "Phép so sánh dùng cùng số tuần trước và sau. Nó không chứng minh thay đổi của bạn là nguyên nhân: mùa vụ và các đợt cập nhật của Google cũng làm số liệu thay đổi.",
  "improve.verdict.better": "Tốt hơn trước khi sửa.",
  "improve.verdict.worse": "Kém hơn trước khi sửa.",
  "improve.verdict.mixed":
    "Lẫn lộn: vị trí và lượt nhấp thay đổi ngược chiều nhau.",
  "improve.verdict.unclear": "Chưa có khác biệt rõ ràng.",
  "improve.verdict.early":
    "Mới có {days} ngày dữ liệu. Cần {needed} ngày để kết luận.",
  "improve.note.label": "Ghi chú",
  "improve.note.placeholder": "Bạn đã sửa gì hoặc định sửa gì",
  "improve.note.save": "Lưu ghi chú",
  "improve.banner.title": "Lượt nhấp từ tìm kiếm giảm",
  "improve.banner":
    "{clicks, number} lượt nhấp từ Google trong khoảng {start} đến {end}. Một tuần bình thường có khoảng {usual, number} lượt.",
  "improve.banner.action": "Xem mục bị giảm",
};
