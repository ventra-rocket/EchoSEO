import { describe, expect, it } from "vitest";
import { commonPhrases, stripVietnameseAccents } from "@/shared/keyword-ideas";

describe("commonPhrases", () => {
  it("counts whole phrases beside the seed and keeps the longest form", () => {
    expect(
      commonPhrases(
        [
          "giày cầu lông giá rẻ",
          "giày cầu lông nữ giá rẻ",
          "mua giày cầu lông giá rẻ",
          "giày cầu lông nữ",
          "giày cầu lông nữ yonex",
        ],
        "giày cầu lông",
        10,
      ),
    ).toEqual([
      { phrase: "giá rẻ", count: 3 },
      { phrase: "nữ", count: 3 },
    ]);
  });

  it("leaves out function words and fragments of a longer phrase", () => {
    expect(
      commonPhrases(
        [
          "giày nào tốt nhất",
          "giày nào tốt nhất cho nam",
          "giày nào tốt nhất cho nữ",
          "giày tốt nhất cho trẻ",
          "giày nào tốt",
        ],
        "giày",
        10,
      ).map(({ phrase }) => phrase),
    ).not.toEqual(expect.arrayContaining(["nào"]));
    expect(
      commonPhrases(
        ["vợt tốt nhất", "vợt tốt nhất 2026", "vợt nhẹ tốt nhất"],
        "vợt",
        10,
      ),
    ).toEqual([{ phrase: "tốt nhất", count: 3 }]);
  });
});

describe("stripVietnameseAccents", () => {
  it("handles stacked marks and đ", () => {
    expect(stripVietnameseAccents("Điện thoại rẻ nhất")).toBe(
      "Dien thoai re nhat",
    );
  });
});
