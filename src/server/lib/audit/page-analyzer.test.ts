import { describe, expect, it } from "vitest";
import { analyzeHtml } from "./page-analyzer";

function analyze(html: string) {
  return analyzeHtml(html, "https://example.com/page", 200, 10);
}

describe("analyzeHtml meta names", () => {
  it("reads mixed-case meta description and robots names", () => {
    // Meta names are ASCII case-insensitive in HTML; a theme that writes
    // `name="Description"` has a description, and `NAME="ROBOTS"` a noindex.
    const analysis = analyze(
      '<html><head><meta name="Description" content="  A real description. "><meta NAME="ROBOTS" content="noindex"></head><body></body></html>',
    );

    expect(analysis.metaDescription).toBe("A real description.");
    expect(analysis.robotsMeta).toBe("noindex");
  });
});

describe("analyzeHtml word count", () => {
  it("counts words in scripts written without spaces", () => {
    // A whitespace split read each of these paragraphs as one word, flagging
    // every Chinese, Japanese or Thai page as thin content.
    const chinese = analyze(
      "<html><body><p>我们的产品帮助企业提高搜索引擎排名</p></body></html>",
    );
    const thai = analyze(
      "<html><body><p>บริษัทของเราช่วยให้ธุรกิจเติบโต</p></body></html>",
    );

    expect(chinese.wordCount).toBeGreaterThan(5);
    expect(thai.wordCount).toBeGreaterThan(3);
  });

  it("leaves space-separated languages counted by whitespace", () => {
    // Vietnamese writes one syllable per space-separated token; the count must
    // not change for it, or every existing thin-content verdict would shift.
    const analysis = analyze(
      "<html><body><p>Xây dựng hệ thống</p><p>đẳng cấp thế giới</p></body></html>",
    );

    expect(analysis.wordCount).toBe(8);
  });
});
