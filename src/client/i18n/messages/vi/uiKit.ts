import type { uiKit as en } from "../en/uiKit";

export const uiKit: Record<keyof typeof en, string> = {
  "ui.loading": "Đang tải",
  "ui.remove": "Bỏ {name}",
  "ui.showPassword": "Hiện mật khẩu",
  "ui.optional": "Không bắt buộc",
  "ui.moreInfo": "Thông tin thêm",
  "ui.counter.near": "Gần tới giới hạn {limit, number} ký tự",
  "ui.counter.at": "Đã tới giới hạn {limit, number} ký tự",
  "ui.counter.over": "Vượt giới hạn {limit, number} ký tự",
  "ui.step.done": "đã xong",
  "ui.step.current": "đang làm",
  "ui.step.upcoming": "chưa bắt đầu",
  "ui.step.error": "có lỗi",
  "ui.chart.label":
    "{label}. Biểu đồ có {count, plural, other {# điểm}}. Dùng phím mũi tên để đọc từng điểm.",
  "ui.chart.noValue": "không có số liệu",
  "ui.chart.total": "Tổng",
  "ui.chart.empty": "Chưa có dữ liệu",
};
