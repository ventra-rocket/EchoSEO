import { describe, expect, it } from "vitest";
import {
  aggregateAiVisibility,
  type AggregationInput,
} from "./aiVisibilityAggregation";

const brand = { name: "Acme", domain: "acme.com", aliases: [], own: true };
const globex = {
  name: "Globex",
  domain: "globex.com",
  aliases: [],
  own: false,
};
const initech = {
  name: "Initech",
  domain: "initech.com",
  aliases: [],
  own: false,
};

type Answer = AggregationInput["answers"][number];

function answer(
  id: string,
  runId: string,
  promptId: string,
  engine: Answer["engine"],
  status: Answer["status"] = "completed",
): Answer {
  return { id, runId, promptId, engine, status };
}

function mentions(answerId: string, own: boolean, globexToo = false) {
  return [
    { answerId, domain: "acme.com", own: true, mentioned: own, cited: false },
    {
      answerId,
      domain: "globex.com",
      own: false,
      mentioned: globexToo,
      cited: false,
    },
    {
      answerId,
      domain: "initech.com",
      own: false,
      mentioned: false,
      cited: false,
    },
  ];
}

function input(): AggregationInput {
  return {
    runs: [
      { id: "r1", createdAt: "2026-12-01T00:00:00Z", status: "completed" },
      { id: "r2", createdAt: "2026-12-08T00:00:00Z", status: "partial" },
    ],
    prompts: [
      { id: "p1", text: "best crm", topic: "crm" },
      { id: "p2", text: "is acme.com good", topic: null },
    ],
    answers: [
      answer("a1", "r1", "p1", "chat_gpt"),
      answer("a2", "r1", "p1", "claude"),
      answer("a3", "r2", "p1", "chat_gpt"),
      answer("a4", "r2", "p1", "claude", "failed"),
      answer("a5", "r2", "p2", "chat_gpt"),
      // A run outside the window must not count.
      answer("x1", "old", "p1", "chat_gpt"),
    ],
    mentions: [
      ...mentions("a1", true),
      ...mentions("a2", false, true),
      ...mentions("a3", false, true),
      ...mentions("a5", true, true),
      ...mentions("x1", true),
    ],
    citations: [
      { answerId: "a1", domain: "acme.com" },
      { answerId: "a1", domain: "wiki.org" },
      { answerId: "a3", domain: "wiki.org" },
      { answerId: "a3", domain: "wiki.org" },
      { answerId: "a5", domain: "blog.globex.com" },
      { answerId: "x1", domain: "old.example" },
    ],
    brand,
    competitors: [globex, initech],
  };
}

describe("aggregateAiVisibility", () => {
  const result = aggregateAiVisibility(input());

  it("rates only completed answers in the window", () => {
    // a1 yes, a2 no, a3 no, a5 yes; a4 failed and x1 out of window.
    expect(result.overall).toEqual({ completed: 4, mentioned: 2, rate: 50 });
  });

  it("builds a trend point per run with per-engine rates", () => {
    expect(result.trend.map((point) => point.runId)).toEqual(["r1", "r2"]);
    expect(result.trend[0].byEngine).toEqual({
      chat_gpt: { completed: 1, mentioned: 1, rate: 100 },
      claude: { completed: 1, mentioned: 0, rate: 0 },
    });
    // The failed Claude answer is no data, not a miss.
    expect(result.trend[1].byEngine.claude).toBeUndefined();
    expect(result.trend[1].overall).toEqual({
      completed: 2,
      mentioned: 1,
      rate: 50,
    });
  });

  it("gives each prompt its engine rates and the latest answer state", () => {
    const p1 = result.prompts[0];
    expect(p1.engines.chat_gpt).toEqual({
      completed: 2,
      mentioned: 1,
      rate: 50,
      latest: "not_mentioned",
    });
    expect(p1.engines.claude).toMatchObject({ latest: "failed", rate: 0 });
    expect(p1.branded).toBe(false);
    expect(p1.competitorsNamed).toEqual(["Globex"]);
    expect(result.prompts[1]).toMatchObject({
      branded: true,
      engines: { chat_gpt: { latest: "mentioned", rate: 100 } },
    });
  });

  it("shares mentions among currently tracked brands, zero rows included", () => {
    expect(
      result.share.map(({ name, mentions: count, sharePct }) => ({
        name,
        count,
        sharePct,
      })),
    ).toEqual([
      { name: "Globex", count: 3, sharePct: 60 },
      { name: "Acme", count: 2, sharePct: 40 },
      { name: "Initech", count: 0, sharePct: 0 },
    ]);
  });

  it("ranks cited domains by answers citing them and labels brand domains", () => {
    expect(result.citedDomains).toEqual([
      { domain: "wiki.org", citations: 3, answers: 2, brand: null },
      {
        domain: "acme.com",
        citations: 1,
        answers: 1,
        brand: { name: "Acme", own: true },
      },
      {
        domain: "blog.globex.com",
        citations: 1,
        answers: 1,
        brand: { name: "Globex", own: false },
      },
    ]);
  });

  it("reports no rates and no share before any answer arrives", () => {
    const empty = aggregateAiVisibility({
      ...input(),
      runs: [],
      answers: [],
      mentions: [],
      citations: [],
    });
    expect(empty.overall.rate).toBeNull();
    expect(empty.share.every((row) => row.sharePct === null)).toBe(true);
    expect(empty.prompts[0].engines).toEqual({});
  });
});
