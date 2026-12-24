import type { savedModals as en } from "../en/savedModals";

// Saved Keywords: header, bulk-tags modal, tag management rows and their confirmations.
export const savedModals: Record<keyof typeof en, string> = {
  "saved.header.subtitle":
    "Những từ khóa bạn chọn để làm. Nhóm chúng bằng thẻ và xuất ra khi cần.",
  "saved.header.actionsMenu.trigger": "Thao tác",
  "saved.header.actionsMenu.updating": "Đang cập nhật...",
  "saved.header.actionsMenu.updateStats": "Cập nhật số liệu từ khóa",
  "saved.header.actionsMenu.updateStatsHint": "Lượng tìm kiếm, độ khó & CPC",

  "saved.importModal.trigger": "Nhập từ khóa",
  "saved.importModal.title": "Nhập danh sách từ khóa",
  "saved.importModal.subtitle":
    "Dán mỗi dòng một từ khóa, hoặc một file CSV có từ khóa ở cột đầu tiên.",
  "saved.importModal.keywordsLabel": "Từ khóa",
  "saved.importModal.keywordsPlaceholder":
    "giày chạy bộ tốt nhất\ngiày chạy bộ cho bàn chân bẹt",
  "saved.importModal.count": "{count, plural, other {# từ khóa}} sẽ được nhập",
  "saved.importModal.tooMany":
    "{count, number} từ khóa. Mỗi lần chỉ nhập tối đa {max, number} từ khóa.",
  "saved.importModal.countryLabel": "Quốc gia",
  "saved.importModal.tagLabel": "Thẻ",
  "saved.importModal.tagPlaceholder": "VD: Danh sách khách hàng",
  "saved.importModal.fetchStats":
    "Lấy lượng tìm kiếm, độ khó và CPC ngay. Mỗi từ khóa là một lượt tra cứu DataForSEO có tính phí.",
  "saved.importModal.submit": "Nhập",
  "saved.importModal.importing": "Đang nhập...",
  "saved.importModal.success": "{count, plural, other {Đã nhập # từ khóa}}",
  "saved.importModal.errorDefault": "Nhập từ khóa thất bại.",

  "saved.bulkTagsModal.title": "Cập nhật thẻ",
  "saved.bulkTagsModal.subtitle":
    "Áp dụng hoặc gỡ thẻ trên {count, plural, other {# từ khóa đã chọn}}.",
  "saved.bulkTagsModal.addTagsTab": "Thêm thẻ",
  "saved.bulkTagsModal.removeTagsTab": "Gỡ thẻ",
  "saved.bulkTagsModal.removeFromSelectionTitle": "Bỏ khỏi lựa chọn",
  "saved.bulkTagsModal.searchPlaceholder": "Tìm hoặc tạo…",
  "saved.bulkTagsModal.createQuery": "Tạo “{query}”",
  "saved.bulkTagsModal.emptyNoTags":
    "Chưa có thẻ nào. Nhập tên ở trên để tạo thẻ mới.",
  "saved.bulkTagsModal.emptyNoMatches":
    "Không có thẻ nào khớp với tìm kiếm đó.",
  "saved.bulkTagsModal.removeEmpty":
    "Các từ khóa đã chọn không có thẻ nào để gỡ.",
  "saved.bulkTagsModal.removeHint":
    "Chọn những thẻ cần gỡ khỏi các từ khóa đã chọn.",
  "saved.bulkTagsModal.willBeRemovedTitle": "Sẽ được gỡ",
  "saved.bulkTagsModal.clickToRemoveTitle": "Nhấp để gỡ",
  "saved.bulkTagsModal.removeSummary":
    "{count, plural, other {# thẻ}} sẽ được gỡ khỏi các từ khóa đã chọn.",
  "saved.bulkTagsModal.apply": "Áp dụng",

  "saved.tagManage.updateSuccessToast": "Đã cập nhật thẻ",
  "saved.tagManage.updateErrorFallback": "Không thể cập nhật thẻ",
  "saved.tagManage.deleteSuccessToast": "Đã xóa thẻ",
  "saved.tagManage.deleteErrorFallback":
    "Không thể xóa thẻ. Hãy gỡ thẻ khỏi tất cả từ khóa rồi thử lại.",

  "saved.tagManage.row.renameLabel": "Đổi tên",
  "saved.tagManage.row.colorLabel": "Màu",
  "saved.tagManage.row.color.slate": "Xám",
  "saved.tagManage.row.color.rose": "Hồng",
  "saved.tagManage.row.color.amber": "Hổ phách",
  "saved.tagManage.row.color.lime": "Xanh chanh",
  "saved.tagManage.row.color.emerald": "Xanh lục bảo",
  "saved.tagManage.row.color.sky": "Xanh da trời",
  "saved.tagManage.row.color.violet": "Tím",
  "saved.tagManage.row.color.fuchsia": "Hồng cánh sen",
  "saved.tagManage.row.delete": "Xóa",
  "saved.tagManage.row.save": "Lưu",

  "saved.deleteModal.title": "Xóa từ khóa?",
  "saved.deleteModal.body":
    "Thao tác này sẽ xóa vĩnh viễn {count, plural, other {# từ khóa đã lưu}}.",
  "saved.deleteModal.confirm": "Xóa {count, plural, other {# từ khóa}}",
};
