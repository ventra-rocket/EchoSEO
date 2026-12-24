import type { aiSource as en } from "../en/aiSource";

// Dịch vụ hỏi các công cụ AI. Xem en/aiSource.ts để biết phạm vi.
export const aiSource: Record<keyof typeof en, string> = {
  "aiSource.label.cloro": "cloro.dev: đúng như trên ứng dụng",
  "aiSource.label.openrouter": "OpenRouter: API của mô hình",
  "aiSource.label.dataforseo": "DataForSEO: API của mô hình",
  "aiSource.label.none": "Chưa kết nối",
  "aiSource.cost.cloro":
    "cloro.dev: {answers, number} câu trả lời, {credits, number} credit.",
  "aiSource.cost.openrouter":
    "OpenRouter: {answers, number} câu trả lời, thường từ {low} đến {high}.",
  "aiSource.cost.dataforseo":
    "DataForSEO: {answers, number} câu trả lời. Giá tùy mô hình và độ dài câu trả lời.",
  "aiSource.missing.title": "Kết nối một dịch vụ để hỏi các công cụ AI",
  "aiSource.missing.body":
    "EchoSEO không có cách miễn phí để đọc câu trả lời của AI. Hãy đặt một trong các khóa sau trên máy chủ rồi khởi động lại. Bạn trả tiền trực tiếp cho dịch vụ đó.",
  "aiSource.missing.openrouter":
    "ChatGPT, Claude, Gemini và Perplexity qua API. Không cần mua gói, thường từ {low} đến {high} mỗi câu trả lời.",
  "aiSource.missing.cloro":
    "ChatGPT, Gemini, Google AI Overview và Google AI Mode đúng như người dùng thấy. Gói miễn phí có một ít credit mỗi tháng.",
  "aiSource.missing.dataforseo":
    "Nếu bạn đã dùng DataForSEO, khóa của dịch vụ này cũng hỏi được các mô hình.",
  "aiSource.missing.docs": "Hướng dẫn thiết lập",
};
