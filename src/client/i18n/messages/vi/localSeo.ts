import type { localSeo as en } from "../en/localSeo";

// Local SEO: the Google Maps rank grid — trackers, the run heatmap, history,
// competitors and the setup form.
export const localSeo: Record<keyof typeof en, string> = {
  "nav.localSeo": "Thứ hạng bản đồ",
  "localSeo.page.subtitle":
    "Xem doanh nghiệp đứng thứ mấy trên Google Maps ở từng điểm quanh khu vực",

  "localSeo.action.addBusiness": "Thêm doanh nghiệp",
  "localSeo.action.back": "Quay lại danh sách",
  "localSeo.action.cancel": "Hủy",
  "localSeo.action.create": "Tạo theo dõi",
  "localSeo.action.save": "Lưu thay đổi",
  "localSeo.action.delete": "Xóa",
  "localSeo.action.edit": "Sửa",
  "localSeo.action.runNow": "Chạy ngay",

  "localSeo.list.heading": "Doanh nghiệp đang theo dõi",
  "localSeo.list.empty.title": "Chưa theo dõi doanh nghiệp nào",
  "localSeo.list.empty.body":
    "Thêm một doanh nghiệp để xem thứ hạng Google Maps của nó tại từng điểm trên lưới quanh vị trí, theo các từ khóa khách hàng hay tìm.",
  "localSeo.list.keywordCount": "{count} từ khóa",
  "localSeo.list.neverRun": "Chưa chạy",

  "localSeo.area.summary": "Lưới {size}×{size} · rộng {span}",
  "localSeo.unit.km": "Ki-lô-mét",
  "localSeo.unit.mi": "Dặm",
  "localSeo.unit.kmValue": "{value} km",
  "localSeo.unit.miValue": "{value} dặm",

  "localSeo.schedule.manual": "Chỉ chạy thủ công",
  "localSeo.schedule.weekly": "Hàng tuần",
  "localSeo.schedule.monthly": "Hàng tháng",
  "localSeo.skip.plan_required":
    "Lần chạy theo lịch gần nhất bị bỏ qua: gói của workspace không bao gồm tính năng này.",
  "localSeo.skip.key_missing":
    "Lần chạy theo lịch gần nhất bị bỏ qua: chưa kết nối khóa DataForSEO.",
  "localSeo.skip.source_missing":
    "Lần chạy theo lịch gần nhất bị bỏ qua: chưa kết nối dịch vụ nào tìm được trên Google Maps. Hãy đặt BRIGHTDATA_API_KEY và BRIGHTDATA_SERP_ZONE trên máy chủ, hoặc thêm khóa DataForSEO.",
  "localSeo.skip.no_keywords":
    "Lần chạy theo lịch gần nhất bị bỏ qua: chưa có từ khóa nào.",

  "localSeo.run.status.queued": "Đang chờ",
  "localSeo.run.status.running": "Đang chạy",
  "localSeo.run.status.completed": "Hoàn tất",
  "localSeo.run.status.partial": "Một phần",
  "localSeo.run.status.failed": "Thất bại",
  "localSeo.run.inProgress": "Đang chạy",
  "localSeo.run.startedToast":
    "Đã bắt đầu chạy. Các điểm sẽ hiện dần khi có kết quả tìm kiếm.",
  "localSeo.run.startError": "Không thể bắt đầu lần chạy.",
  "localSeo.run.confirmTitle": "Chạy lưới ngay bây giờ?",
  "localSeo.run.confirmBody":
    "Lần chạy này thực hiện {searches} lượt tìm trên Google Maps ({points} điểm × {keywords} từ khóa).",
  "localSeo.run.confirmNote":
    "Lượt tìm bị lỗi sẽ không được thử lại, nên không bị tính phí hai lần. Điểm lỗi sẽ hiện là lỗi trên lưới.",
  "localSeo.run.confirmAction": "Chạy tìm kiếm",
  "localSeo.run.center": "Tâm {lat}, {lng}",
  "localSeo.run.depthSame":
    "Mỗi lượt tìm trả về {max} kết quả. Nơi doanh nghiệp đứng sau kết quả cuối cùng được tính là không thấy và không đưa vào thứ hạng trung bình.",
  "localSeo.run.depthRange":
    "Các lượt tìm trả về từ {min} đến {max} kết quả. Nơi doanh nghiệp đứng sau kết quả cuối cùng được tính là không thấy và không đưa vào thứ hạng trung bình.",
  "localSeo.error.runActive":
    "Doanh nghiệp này đang có một lần chạy. Hãy đợi nó xong.",

  "localSeo.estimate.perRun":
    "Mỗi lần chạy: {points} điểm × {keywords} từ khóa = {searches} lượt tìm.",
  "localSeo.estimate.scheduled":
    "Lần chạy theo lịch sẽ tự thực hiện đúng các lượt tìm này mỗi khi đến hạn.",
  "localSeo.cost.dataforseo":
    "Tốn khoảng {cost} trên tài khoản DataForSEO của bạn.",
  "localSeo.cost.brightdata":
    "Mỗi lượt tìm là một yêu cầu trên tài khoản Bright Data của bạn. Mỗi tháng miễn phí {free, number} yêu cầu đầu tiên, sau đó {price} cho mỗi 1.000 yêu cầu.",

  "localSeo.source.brightdata": "Dữ liệu từ Bright Data",
  "localSeo.source.dataforseo": "Dữ liệu từ DataForSEO",
  "localSeo.source.missing.title": "Kết nối dịch vụ tìm kiếm trên Google Maps",
  "localSeo.source.missing.body":
    "Để chạy lưới, bạn cần một trong hai dịch vụ sau. Bạn trả tiền trực tiếp cho dịch vụ đó.",
  "localSeo.source.missing.brightdata":
    "BRIGHTDATA_API_KEY và BRIGHTDATA_SERP_ZONE trên máy chủ: miễn phí {free, number} yêu cầu mỗi tháng, sau đó {price} cho mỗi 1.000 yêu cầu. Khởi động lại máy chủ sau khi đặt.",
  "localSeo.source.missing.dataforseo":
    "Khóa DataForSEO, thêm trong Cài đặt hoặc đặt DATAFORSEO_API_KEY trên máy chủ: khoảng {price} mỗi lượt tìm.",
  "localSeo.source.missing.docs": "Hướng dẫn thiết lập",

  "localSeo.pointError.provider_error":
    "Nhà cung cấp dữ liệu không hoàn tất được lượt tìm này.",
  "localSeo.pointError.key_missing":
    "Chưa kết nối khóa DataForSEO nên lần chạy đã dừng.",
  "localSeo.pointError.auth_failed":
    "DataForSEO từ chối khóa nên lần chạy đã dừng. Hãy kiểm tra khóa trong phần cài đặt.",
  "localSeo.pointError.insufficient_credits":
    "Hết credit nên lần chạy đã dừng.",
  "localSeo.pointError.brightdata.key_missing":
    "BRIGHTDATA_API_KEY hoặc BRIGHTDATA_SERP_ZONE không còn được đặt trên máy chủ nên lần chạy đã dừng.",
  "localSeo.pointError.brightdata.auth_failed":
    "Bright Data từ chối khóa hoặc zone nên lần chạy đã dừng. Hãy kiểm tra BRIGHTDATA_API_KEY và BRIGHTDATA_SERP_ZONE trên máy chủ.",
  "localSeo.pointError.brightdata.insufficient_credits":
    "Tài khoản Bright Data bị tạm khóa hoặc hết tiền nên lần chạy đã dừng. Hãy kiểm tra trang thanh toán của tài khoản đó.",
  "localSeo.pointError.cid_missing":
    "Một số kết quả trả về không có CID nên không biết doanh nghiệp này có trong đó hay không.",
  "localSeo.pointError.run_stopped": "Lần chạy đã dừng trước khi tìm điểm này.",

  "localSeo.detail.notFound":
    "Doanh nghiệp này không được theo dõi trong dự án này.",
  "localSeo.detail.nextRun": "Lần chạy theo lịch kế tiếp: {date}",
  "localSeo.detail.noRuns":
    "Hãy chạy lưới để xem doanh nghiệp đứng thứ mấy tại từng điểm này.",

  "localSeo.setup.heading": "Mỗi lần chạy tìm gì",
  "localSeo.setup.keywords": "Từ khóa",
  "localSeo.setup.cid": "Google CID",

  "localSeo.stat.averageRank": "Thứ hạng trung bình",
  "localSeo.stat.top3": "Tỉ lệ top 3",
  "localSeo.stat.found": "Số điểm xuất hiện",
  "localSeo.stat.foundValue": "{found}/{total}",
  "localSeo.stat.failed": "Lượt tìm lỗi",

  "localSeo.heatmap.heading": "Lưới thứ hạng",
  "localSeo.heatmap.north": "B",
  "localSeo.heatmap.label": "Thứ hạng tại từng điểm của lưới, phía bắc ở trên",
  "localSeo.legend.top3": "Hạng 1–3",
  "localSeo.legend.top10": "Hạng 4–10",
  "localSeo.legend.below10": "Từ hạng 11 trở xuống",
  "localSeo.legend.none": "Không thấy",
  "localSeo.legend.failed": "Tìm lỗi",
  "localSeo.legend.center": "Tâm",
  "localSeo.point.heading": "Điểm đang chọn",
  "localSeo.cell.position": "Hàng {row}, cột {col}",
  "localSeo.cell.rank": "Hạng #{rank}",
  "localSeo.cell.notFound":
    "{count, plural, =0 {Không có địa điểm nào được trả về tại đây} other {Không thấy trong # kết quả trả về tại đây}}",
  "localSeo.cell.failed": "tìm lỗi",
  "localSeo.cell.pending": "Đang chờ kết quả tìm",
  "localSeo.cell.pickHint":
    "Chọn một điểm trên lưới để xem thứ hạng và các doanh nghiệp hiện ở đó.",
  "localSeo.cell.offset":
    "Cách tâm {vertical} về phía {ns}, {horizontal} về phía {ew}",
  "localSeo.dir.north": "bắc",
  "localSeo.dir.south": "nam",
  "localSeo.dir.east": "đông",
  "localSeo.dir.west": "tây",
  "localSeo.listing.sponsored": "QC",

  "localSeo.competitors.heading": "Đối thủ xuất hiện nhiều nhất",
  "localSeo.competitors.empty": "Không có doanh nghiệp nào khác.",
  "localSeo.competitors.business": "Doanh nghiệp",
  "localSeo.competitors.points": "Số điểm",
  "localSeo.competitors.top3": "Trong top 3",
  "localSeo.competitors.averageRank": "Hạng TB",
  "localSeo.competitors.rating": "Đánh giá",
  "localSeo.competitors.ratingValue": "{rating, number} ★ ({reviews, number})",

  "localSeo.history.heading": "Lịch sử chạy",
  "localSeo.history.empty": "Chưa có lần chạy nào",
  "localSeo.history.manual": "Thủ công",
  "localSeo.history.scheduled": "Theo lịch",
  "localSeo.history.progress": "{done}/{total} lượt tìm",
  "localSeo.history.average": "TB {rank}",
  "localSeo.history.top3": "top 3: {percent}%",

  "localSeo.delete.title": "Xóa theo dõi này?",
  "localSeo.delete.body":
    "{name} cùng toàn bộ lịch sử chạy sẽ bị xóa. Không thể hoàn tác.",
  "localSeo.delete.doneToast": "Đã xóa theo dõi.",
  "localSeo.delete.error": "Không thể xóa theo dõi.",

  "localSeo.form.createTitle": "Theo dõi doanh nghiệp trên Google Maps",
  "localSeo.form.editTitle": "Sửa theo dõi",
  "localSeo.form.createdToast": "Đã tạo theo dõi.",
  "localSeo.form.updatedToast": "Đã cập nhật theo dõi.",
  "localSeo.form.saveError": "Không thể lưu theo dõi.",
  "localSeo.form.mapsLink": "Liên kết Google Maps",
  "localSeo.form.mapsLinkRead": "Điền tự động",
  "localSeo.form.mapsLinkHint":
    "Dán liên kết Google Maps đầy đủ của doanh nghiệp để điền tên, CID và vị trí. Liên kết rút gọn maps.app.goo.gl không chứa các thông tin này.",
  "localSeo.form.mapsLinkRead.done":
    "Đã điền những gì liên kết có. Hãy kiểm tra các ô bên dưới.",
  "localSeo.form.mapsLinkUnreadable":
    "Liên kết này không có thông tin địa điểm. Mở doanh nghiệp trên Google Maps rồi sao chép liên kết đầy đủ trên thanh địa chỉ.",
  "localSeo.form.business.heading": "Doanh nghiệp",
  "localSeo.form.businessName": "Tên doanh nghiệp",
  "localSeo.form.cid": "Google CID (nên có)",
  "localSeo.form.domain": "Tên miền website",
  "localSeo.form.domainPlaceholder": "example.com",
  "localSeo.form.matchHint":
    "Có CID thì chỉ đúng địa điểm đó được tính, không bao giờ tính nhầm doanh nghiệp trùng tên. Không có CID thì tên phải khớp chính xác, và cả website nếu bạn nhập.",
  "localSeo.form.address": "Địa chỉ",
  "localSeo.form.area.heading": "Khu vực",
  "localSeo.form.latitude": "Vĩ độ tâm",
  "localSeo.form.longitude": "Kinh độ tâm",
  "localSeo.form.move.label": "Dời tâm {step}:",
  "localSeo.form.move.north": "Bắc",
  "localSeo.form.move.south": "Nam",
  "localSeo.form.move.east": "Đông",
  "localSeo.form.move.west": "Tây",
  "localSeo.form.gridSize": "Lưới",
  "localSeo.form.gridSizeOption": "{size}×{size} ({points} điểm)",
  "localSeo.form.unit": "Đơn vị khoảng cách",
  "localSeo.form.spacing": "Khoảng cách giữa các điểm",
  "localSeo.form.spacingBoth": "các điểm cách nhau {primary} ({secondary})",
  "localSeo.form.country": "Quốc gia",
  "localSeo.form.language": "Ngôn ngữ tìm kiếm",
  "localSeo.form.keywords": "Từ khóa, mỗi dòng một từ (tối đa {max})",
  "localSeo.form.tooManyKeywords":
    "Lưới {size}×{size} theo dõi được tối đa {max} từ khóa mỗi lần chạy. Hãy bớt từ khóa hoặc chọn lưới nhỏ hơn.",
  "localSeo.form.schedule": "Lịch chạy",
};
