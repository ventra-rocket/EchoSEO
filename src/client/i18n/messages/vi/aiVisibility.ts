import type { aiVisibility as en } from "../en/aiVisibility";

// Theo dõi câu lệnh AI (prompt tracking). Xem en/aiVisibility.ts để biết phạm vi.
export const aiVisibility: Record<keyof typeof en, string> = {
  "nav.aiVisibility": "Theo dõi câu lệnh",

  "aiVisibility.page.subtitle":
    "Theo dõi tần suất các công cụ AI như ChatGPT, Gemini và Perplexity nhắc đến thương hiệu của bạn khi được hỏi những câu khách hàng thường hỏi.",
  "aiVisibility.page.loadError": "Không thể tải dữ liệu theo dõi câu lệnh.",
  "aiVisibility.page.paidGate.description":
    "Theo dõi một danh sách câu lệnh trên bốn công cụ AI mỗi tuần để biết mỗi công cụ nhắc đến thương hiệu của bạn thường xuyên đến đâu, nhắc đến đối thủ nào thay vào đó và trích dẫn những trang nào.",
  "aiVisibility.page.paidGate.prompts.title": "Câu lệnh của bạn, mỗi tuần",
  "aiVisibility.page.paidGate.prompts.body":
    "Hỏi cùng những câu hỏi theo lịch và theo dõi tỷ lệ được nhắc đến thay đổi ra sao.",
  "aiVisibility.page.paidGate.competitors.title": "Thị phần so với đối thủ",
  "aiVisibility.page.paidGate.competitors.body":
    "Xem câu trả lời nhắc đến những thương hiệu nào và thị phần của bạn so với họ.",
  "aiVisibility.page.paidGate.citations.title": "Nguồn được trích dẫn",
  "aiVisibility.page.paidGate.citations.body":
    "Tìm các tên miền được công cụ AI trích dẫn nhiều nhất, kể cả trang của chính bạn.",

  "aiVisibility.run.button": "Chạy kiểm tra",
  "aiVisibility.run.running": "Đang kiểm tra…",
  "aiVisibility.run.started":
    "Đã bắt đầu kiểm tra. Câu trả lời sẽ hiện ra khi về tới.",
  "aiVisibility.run.alreadyRunning": "Đang có một lượt kiểm tra chạy.",
  "aiVisibility.run.errorDefault": "Không thể bắt đầu kiểm tra.",
  "aiVisibility.run.status.queued": "Đang chờ",
  "aiVisibility.run.status.running": "Đang chạy",
  "aiVisibility.run.status.completed": "Hoàn tất",
  "aiVisibility.run.status.partial": "Vài câu trả lời bị lỗi",
  "aiVisibility.run.status.failed": "Thất bại",
  "aiVisibility.run.latest": "Lần kiểm tra gần nhất",
  "aiVisibility.run.never": "Chưa có lượt kiểm tra nào",
  "aiVisibility.run.trigger.scheduled": "Theo lịch, {date}",
  "aiVisibility.run.trigger.manual": "Chạy thủ công, {date}",
  "aiVisibility.run.schedule": "Kiểm tra hằng tuần",
  "aiVisibility.run.schedule.on": "Đang bật",
  "aiVisibility.run.schedule.off": "Đang tắt",
  "aiVisibility.run.schedule.next": "Lần tới {date}",
  "aiVisibility.run.skip.no_prompts":
    "Lượt kiểm tra theo lịch gần nhất bị bỏ qua: chưa có câu lệnh.",
  "aiVisibility.run.skip.plan_required":
    "Lượt kiểm tra theo lịch gần nhất bị bỏ qua: cần gói trả phí.",
  "aiVisibility.run.skip.key_missing":
    "Lượt kiểm tra theo lịch gần nhất bị bỏ qua: chưa kết nối dịch vụ nào hỏi được các công cụ đã chọn.",

  "aiVisibility.confirm.title": "Chạy kiểm tra ngay?",
  "aiVisibility.confirm.body":
    "Lượt này sẽ lấy {answers, number} câu trả lời ({prompts, number} câu lệnh × {engines, number} công cụ).",
  "aiVisibility.confirm.credits":
    "Bạn trả tiền cho các dịch vụ dưới đây. Câu trả lời lỗi không được tự động thử lại.",
  "aiVisibility.confirm.run": "Chạy kiểm tra",
  "aiVisibility.confirm.cancel": "Hủy",

  "aiVisibility.settings.title": "Thương hiệu và công cụ",
  "aiVisibility.settings.setupTitle": "Thiết lập theo dõi câu lệnh",
  "aiVisibility.settings.setupBody":
    "Cho biết thương hiệu cần tìm và các đối thủ để so sánh. Không có khoản phí nào cho tới khi bạn chạy kiểm tra hoặc bật lịch hằng tuần.",
  "aiVisibility.settings.brandName": "Tên thương hiệu",
  "aiVisibility.settings.brandDomain": "Tên miền thương hiệu",
  "aiVisibility.settings.aliases": "Tên gọi khác (cách nhau bằng dấu phẩy)",
  "aiVisibility.settings.aliasesHint":
    "Những cách viết câu trả lời có thể dùng, ví dụ tên ngắn hoặc tên tiếng Việt.",
  "aiVisibility.settings.competitors": "Đối thủ",
  "aiVisibility.settings.competitorName": "Tên",
  "aiVisibility.settings.competitorDomain": "Tên miền",
  "aiVisibility.settings.competitorAliases": "Tên gọi khác",
  "aiVisibility.settings.addCompetitor": "Thêm đối thủ",
  "aiVisibility.settings.removeCompetitor": "Xóa đối thủ",
  "aiVisibility.settings.competitorLimit": "Tối đa {max, number} đối thủ.",
  "aiVisibility.settings.engines": "Công cụ AI",
  "aiVisibility.settings.country": "Quốc gia tìm kiếm web",
  "aiVisibility.settings.countryAny": "Mặc định của công cụ",
  "aiVisibility.settings.countryHint":
    "cloro.dev luôn cần một quốc gia và dùng Hoa Kỳ khi bạn chưa chọn.",
  "aiVisibility.settings.schedule": "Chạy kiểm tra mỗi tuần",
  "aiVisibility.settings.scheduleHint":
    "Mỗi lượt kiểm tra hằng tuần hỏi mọi câu lệnh trên mọi công cụ đã chọn và đã kết nối: {answers, number} câu trả lời có tính phí với danh sách câu lệnh hiện tại.",
  "aiVisibility.settings.save": "Lưu",
  "aiVisibility.settings.saved": "Đã lưu thiết lập.",
  "aiVisibility.settings.saveError": "Không thể lưu thiết lập.",
  "aiVisibility.settings.validation":
    "Nhập tên thương hiệu, một tên miền hợp lệ, ít nhất một công cụ, cùng tên và tên miền hợp lệ cho từng đối thủ.",
  "aiVisibility.settings.edit": "Sửa thiết lập",

  "aiVisibility.prompts.title": "Câu lệnh đang theo dõi",
  "aiVisibility.prompts.count": "{count, number}/{max, number} câu lệnh",
  "aiVisibility.prompts.remaining":
    "Bạn có thể thêm {count, number} câu lệnh nữa.",
  "aiVisibility.prompts.addLabel": "Câu lệnh, mỗi dòng một câu",
  "aiVisibility.prompts.addPlaceholder":
    "phần mềm CRM tốt nhất cho doanh nghiệp nhỏ\nnên dùng công cụ quản lý dự án nào",
  "aiVisibility.prompts.topic": "Chủ đề (không bắt buộc)",
  "aiVisibility.prompts.add": "Thêm câu lệnh",
  "aiVisibility.prompts.added":
    "Đã thêm {added, number} câu lệnh{skipped, plural, =0 {} other {, # câu đã được theo dõi từ trước}}.",
  "aiVisibility.prompts.addError": "Không thể thêm câu lệnh.",
  "aiVisibility.prompts.empty":
    "Hãy thêm những câu khách hàng thường hỏi trợ lý AI.",
  "aiVisibility.prompts.empty.title": "Chưa có câu lệnh nào",
  "aiVisibility.prompts.filter.all": "Tất cả",
  "aiVisibility.prompts.filter.branded": "Có thương hiệu",
  "aiVisibility.prompts.filter.nonBranded": "Câu chung",
  "aiVisibility.prompts.filter.none": "Không có câu lệnh nào khớp bộ lọc này.",
  "aiVisibility.prompts.filter.label": "Lọc câu lệnh",
  "aiVisibility.prompts.col.prompt": "Câu lệnh",
  "aiVisibility.prompts.col.overall": "Tỷ lệ được nhắc",
  "aiVisibility.prompts.col.competitors": "Đối thủ được nhắc",
  "aiVisibility.prompts.col.actions": "Thao tác",
  "aiVisibility.prompts.branded": "Có tên thương hiệu",
  "aiVisibility.prompts.actionsFor": "Thao tác với {prompt}",
  "aiVisibility.prompts.edit": "Sửa",
  "aiVisibility.prompts.remove": "Xóa",
  "aiVisibility.prompts.removeConfirm":
    "Các câu trả lời cũ vẫn được giữ trong những lượt kiểm tra trước.",
  "aiVisibility.prompts.removed": "Đã xóa câu lệnh.",
  "aiVisibility.prompts.removeTitle": "Ngừng theo dõi câu lệnh này?",
  "aiVisibility.prompts.updated": "Đã cập nhật câu lệnh.",
  "aiVisibility.prompts.updateError": "Không thể cập nhật câu lệnh.",
  "aiVisibility.prompts.editTitle": "Sửa câu lệnh",
  "aiVisibility.prompts.editTextHint":
    "Đổi nội dung sẽ tạo câu lệnh mới; câu trả lời cũ vẫn gắn với nội dung cũ.",
  "aiVisibility.prompts.save": "Lưu",
  "aiVisibility.prompts.cancel": "Hủy",
  "aiVisibility.prompts.cell.mentioned": "Được nhắc trong câu trả lời gần nhất",
  "aiVisibility.prompts.cell.notMentioned":
    "Không được nhắc trong câu trả lời gần nhất",
  "aiVisibility.prompts.cell.failed": "Câu trả lời gần nhất bị lỗi",
  "aiVisibility.prompts.cell.notShown": "Google không hiện AI Overview",
  "aiVisibility.prompts.cell.pending": "Đang chờ câu trả lời",
  "aiVisibility.prompts.cell.none": "Chưa hỏi",
  "aiVisibility.prompts.openAnswers": "Xem câu trả lời cho {prompt}",

  "aiVisibility.results.overall": "Tỷ lệ thương hiệu được nhắc",
  "aiVisibility.results.overallHint":
    "{mentioned, number}/{completed, number} câu trả lời trong {runs, number} lượt kiểm tra gần nhất",
  "aiVisibility.results.noData": "Chưa có câu trả lời",
  "aiVisibility.results.trend": "Tỷ lệ được nhắc theo từng lượt",
  "aiVisibility.results.trendEmpty":
    "Biểu đồ xu hướng sẽ xuất hiện sau khi lượt kiểm tra đầu tiên hoàn tất.",
  "aiVisibility.results.trendAll": "Tất cả công cụ",
  "aiVisibility.results.share": "Thị phần được nhắc",
  "aiVisibility.results.shareHint":
    "Số câu trả lời nhắc đến từng thương hiệu, tính theo tỷ lệ trên tổng số lần nhắc.",
  "aiVisibility.results.shareCompared":
    "{count, plural, =0 {Chưa có đối thủ để so sánh} other {So với # đối thủ}}",
  "aiVisibility.results.shareEmpty": "Chưa thương hiệu nào được nhắc đến.",
  "aiVisibility.results.shareYou": "Bạn",
  "aiVisibility.results.shareAnswers": "{count, number} câu trả lời",
  "aiVisibility.results.cited": "Tên miền được trích dẫn nhiều nhất",
  "aiVisibility.results.citedHint":
    "Các trang được câu trả lời dẫn link, xếp theo số câu trả lời.",
  "aiVisibility.results.citedEmpty": "Chưa có trích dẫn nào.",
  "aiVisibility.results.citedOwn": "Trang của bạn",
  "aiVisibility.results.citedCompetitor": "Đối thủ: {name}",

  "aiVisibility.answers.title": "Câu trả lời",
  "aiVisibility.answers.loadError": "Không thể tải câu trả lời.",
  "aiVisibility.answers.empty": "Câu lệnh này chưa có câu trả lời.",
  "aiVisibility.answers.checkedAt": "Lượt kiểm tra lúc {date}",
  "aiVisibility.answers.failed":
    "Công cụ này không trả về câu trả lời trong lượt kiểm tra này.",
  "aiVisibility.answers.notShown":
    "Google không hiện AI Overview cho câu lệnh này. Kết quả này không tính vào tỷ lệ được nhắc đến.",
  "aiVisibility.answers.pending": "Đang chờ câu trả lời…",
  "aiVisibility.answers.emptyAnswer": "Công cụ trả về câu trả lời trống.",
  "aiVisibility.answers.brands": "Thương hiệu",
  "aiVisibility.answers.mentioned": "được nhắc",
  "aiVisibility.answers.notMentioned": "không được nhắc",
  "aiVisibility.answers.cited": "được trích dẫn",
  "aiVisibility.answers.sources": "Nguồn được trích dẫn",
};
