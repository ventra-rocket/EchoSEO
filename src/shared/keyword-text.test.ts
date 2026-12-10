import { describe, expect, it } from "vitest";
import { normalizeKeyword } from "@/shared/keyword-text";

// DataForSEO has data only for the stored form of a keyword; any other form of
// the same text silently returns nothing.
describe("normalizeKeyword", () => {
  it.each([
    ["İstanbul otel", "istanbul otel"],
    // Must not become "ıstanbul", which has no data either.
    ["Istanbul otel", "istanbul otel"],
    ["KIRMIZI ELBİSE", "kirmizi elbise"],
    ["ca\u0300 phe\u0302", "c\u00e0 ph\u00ea"], // decomposed Vietnamese accents
    ["\u095e\u094b\u0928", "\u092b\u093c\u094b\u0928"], // precomposed nukta letter
    ["ｉｐｈｏｎｅ", "iphone"],
    ["ｶﾌｪ", "カフェ"],
    ["  schuhe   damen ", "schuhe damen"],
  ])("normalizes %j to %j", (input, expected) => {
    expect(normalizeKeyword(input)).toBe(expected);
  });

  it("keeps a full-width asterisk literal so it never becomes a wildcard", () => {
    expect(normalizeKeyword("best ＊ shoes")).toBe("best ＊ shoes");
  });
});
