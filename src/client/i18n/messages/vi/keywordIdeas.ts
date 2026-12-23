import type { keywordIdeas as en } from "../en/keywordIdeas";

// Free keyword ideas (Google suggestions + Search Console).
export const keywordIdeas: Record<keyof typeof en, string> = {
  "keywordIdeas.view.ideas": "Ý tưởng miễn phí",
  "keywordIdeas.view.volume": "Lượng tìm kiếm",
  "keywordIdeas.subtitle":
    "Từ khóa người dùng thật sự tìm, lấy từ gợi ý của Google và Search Console của bạn. Không cần API key.",
  "keywordIdeas.placeholder": "Nhập một chủ đề, ví dụ giày chạy bộ",
  "keywordIdeas.seedLabel": "Chủ đề hoặc từ khóa",
  "keywordIdeas.submit": "Tìm ý tưởng",
  "keywordIdeas.empty":
    "Bắt đầu bằng một chủ đề khách hàng hay tìm. Bạn sẽ nhận được câu hỏi, từ khóa so sánh và từ khóa mua hàng. Nếu đã kết nối Search Console, bạn còn thấy website của mình đang xuất hiện ra sao với từng từ khóa.",
  "keywordIdeas.loading": "Đang lấy gợi ý từ Google…",
  "keywordIdeas.error": "Không lấy được ý tưởng từ khóa.",
  "keywordIdeas.partial":
    "Google không trả lời một số lượt tra nên danh sách còn thiếu. Hãy tìm lại sau vài phút.",
  "keywordIdeas.site.ready":
    "Lượt hiển thị, lượt nhấp và vị trí là của {property}, từ {from} đến {to}, mọi quốc gia. Dấu gạch nghĩa là Search Console không có số liệu cho từ khóa đó.",
  "keywordIdeas.site.unavailable":
    "Search Console không phản hồi nên chưa có số liệu của website bạn.",
  "keywordIdeas.site.notConnected":
    "<connect>Kết nối Search Console</connect> để biết website của bạn đã xuất hiện với những từ khóa nào.",
  "keywordIdeas.filter.all": "Tất cả ({count, number})",
  "keywordIdeas.filter.question": "Câu hỏi ({count, number})",
  "keywordIdeas.filter.comparison": "So sánh ({count, number})",
  "keywordIdeas.filter.buying": "Mua hàng ({count, number})",
  "keywordIdeas.filter.site": "Đã có hiển thị ({count, number})",
  "keywordIdeas.loadLetters": "Thêm ý tưởng A-Z",
  "keywordIdeas.export": "Xuất CSV",
  "keywordIdeas.phrases": "Hay được nhắc đến:",
  "keywordIdeas.column.keyword": "Từ khóa",
  "keywordIdeas.column.group": "Loại",
  "keywordIdeas.column.impressions": "Lượt hiển thị",
  "keywordIdeas.column.clicks": "Lượt nhấp",
  "keywordIdeas.column.position": "Vị trí TB",
  "keywordIdeas.group.question": "Câu hỏi",
  "keywordIdeas.group.comparison": "So sánh",
  "keywordIdeas.group.buying": "Mua hàng",
  "keywordIdeas.explore": "Tìm ý tưởng cho từ khóa này",
  "keywordIdeas.exploreKeyword": "Tìm ý tưởng cho {keyword}",
  "keywordIdeas.noMatches":
    "Không có từ khóa nào. Hãy thử bộ lọc khác hoặc chủ đề rộng hơn.",
  "keywordIdeas.selected": "{count, plural, other {từ khóa đã chọn}}",
  "keywordIdeas.copy": "Sao chép",
  "keywordIdeas.save": "Lưu từ khóa",
  "keywordIdeas.copied": "Đã sao chép {count, plural, other {# từ khóa}}",
  "keywordIdeas.copyError": "Không sao chép được từ khóa",
  "keywordIdeas.saved": "Đã lưu {count, plural, other {# từ khóa}}",
  "keywordIdeas.saveError": "Không lưu được từ khóa",
};
