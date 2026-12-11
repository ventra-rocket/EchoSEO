import { describe, expect, it } from "vitest";
import { parseKeywordList } from "./keywordListImport";

describe("parseKeywordList", () => {
  it("keeps the first column of a pasted CSV and skips its header", () => {
    expect(
      parseKeywordList(
        'Keyword,Volume\r\n"best shoes",1200\nrunning shoes\t880\n',
      ),
    ).toEqual(["best shoes", "running shoes"]);
  });

  it("drops blank lines and case-only duplicates, keeping the first spelling", () => {
    expect(
      parseKeywordList("SEO Tools\n\n  seo tools \nkeywords\nrank"),
    ).toEqual(["SEO Tools", "rank"]);
  });
});
