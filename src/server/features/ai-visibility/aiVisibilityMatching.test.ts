import { describe, expect, it } from "vitest";
import type { LlmResponseResult } from "@/server/lib/dataforseoLlmSchemas";
import {
  findMentionSpans,
  isBrandedPrompt,
  isOwnedDomain,
  matchBrand,
  parseAiVisibilityAnswer,
  type AiVisibilityBrand,
} from "./aiVisibilityMatching";

const acme: AiVisibilityBrand = {
  name: "Acme",
  domain: "acme.com",
  aliases: ["Acme Tools"],
  own: true,
};

describe("findMentionSpans", () => {
  it("matches whole words only, case-insensitively", () => {
    expect(findMentionSpans("Try ACME or acmesoft.", ["Acme"])).toEqual([
      { start: 4, end: 8 },
    ]);
    expect(findMentionSpans("Acmeville is a town", ["Acme"])).toEqual([]);
  });

  it("does not count a brand that only appears inside a URL or email", () => {
    expect(
      findMentionSpans("See https://acme.com/pricing or hi@acme.com", [
        "Acme",
        "acme.com",
      ]),
    ).toEqual([]);
  });

  it("matches Vietnamese names regardless of Unicode normalization", () => {
    const precomposed = "Phở Hùng";
    const decomposedAnswer = "Quán Phở Hùng ngon".normalize("NFD");
    const spans = findMentionSpans(decomposedAnswer, [precomposed]);
    expect(spans).toHaveLength(1);
    expect(
      decomposedAnswer.slice(spans[0].start, spans[0].end).normalize("NFC"),
    ).toBe(precomposed);
  });

  it("collapses a name contained in a longer alias to one span", () => {
    expect(
      findMentionSpans("Acme Tools is great", ["Acme", "Acme Tools"]),
    ).toEqual([{ start: 0, end: 10 }]);
  });

  it("ignores names shorter than two characters", () => {
    expect(findMentionSpans("a b c", ["a"])).toEqual([]);
  });
});

describe("isOwnedDomain", () => {
  it("accepts the domain and its subdomains, not lookalikes", () => {
    expect(isOwnedDomain("www.acme.com", "acme.com")).toBe(true);
    expect(isOwnedDomain("blog.acme.com", "acme.com")).toBe(true);
    expect(isOwnedDomain("notacme.com", "acme.com")).toBe(false);
    expect(isOwnedDomain("acme.com.evil.example", "acme.com")).toBe(false);
  });
});

describe("matchBrand", () => {
  it("reports mention, citation and first mention offset separately", () => {
    const result = matchBrand(
      {
        answerText: "Top picks: Globex, then Acme Tools.",
        citations: [{ domain: "docs.acme.com" }],
      },
      acme,
    );
    expect(result).toMatchObject({
      mentioned: true,
      cited: true,
      firstMention: 24,
      own: true,
    });
  });

  it("counts the bare stem for a brand named after its domain", () => {
    const domainNamed = { ...acme, name: "acme.com", aliases: [] };
    expect(
      matchBrand({ answerText: "Acme is fine", citations: [] }, domainNamed)
        .mentioned,
    ).toBe(true);
    // An ordinary name never adds its domain stem.
    const other = {
      name: "Best Co",
      domain: "best.com",
      aliases: [],
      own: false,
    };
    expect(
      matchBrand({ answerText: "the best option", citations: [] }, other)
        .mentioned,
    ).toBe(false);
  });
});

describe("isBrandedPrompt", () => {
  it("is true when the prompt names the brand or its domain", () => {
    expect(isBrandedPrompt("Is acme.com legit?", acme)).toBe(true);
    expect(isBrandedPrompt("best tools for builders", acme)).toBe(false);
  });
});

describe("parseAiVisibilityAnswer", () => {
  const response: LlmResponseResult = {
    model_name: "gpt-5",
    web_search: true,
    items: [
      {
        type: "reasoning",
        sections: [{ type: "summary_text", text: "Acme?" }],
      },
      {
        type: "message",
        sections: [
          {
            type: "text",
            text: "Globex leads.\u0000 Acme is second.",
            annotations: [
              { title: "Globex", url: "https://www.globex.com/a" },
              { title: "bad", url: "javascript:alert(1)" },
              { title: "Acme\u0000 docs", url: "https://acme.com/docs" },
              { title: "dup", url: "https://www.globex.com/a" },
            ],
          },
        ],
      },
    ],
  };

  it("keeps message text only, safe unique citations in order, and every brand", () => {
    const parsed = parseAiVisibilityAnswer(response, [
      acme,
      { name: "Globex", domain: "globex.com", aliases: [], own: false },
      { name: "Initech", domain: "initech.com", aliases: [], own: false },
    ]);
    expect(parsed.answerText).toBe("Globex leads. Acme is second.");
    expect(parsed.modelName).toBe("gpt-5");
    expect(parsed.citations).toEqual([
      {
        url: "https://www.globex.com/a",
        domain: "globex.com",
        title: "Globex",
        position: 1,
      },
      {
        url: "https://acme.com/docs",
        domain: "acme.com",
        title: "Acme docs",
        position: 2,
      },
    ]);
    expect(
      parsed.matches.map(({ name, mentioned, cited }) => ({
        name,
        mentioned,
        cited,
      })),
    ).toEqual([
      { name: "Acme", mentioned: true, cited: true },
      { name: "Globex", mentioned: true, cited: true },
      { name: "Initech", mentioned: false, cited: false },
    ]);
  });
});
