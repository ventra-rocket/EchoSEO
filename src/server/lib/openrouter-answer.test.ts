import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/runtime-env", () => ({
  getRequiredEnvValue: async () => "or-key",
}));

import { fetchOpenRouterAnswer } from "@/server/lib/openrouter-answer";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function sentBody(): unknown {
  const body = fetchMock.mock.calls[0][1]?.body;
  return typeof body === "string" ? JSON.parse(body) : undefined;
}

function reply(content: string | null, annotations: unknown[] = []) {
  return Response.json({
    model: "anthropic/claude-haiku-5.5",
    choices: [{ message: { content, annotations } }],
    usage: { completion_tokens: 42 },
  });
}

const ask = {
  engine: "claude",
  prompt: "best crm",
  webSearch: true,
  countryCode: "VN",
} as const;

describe("OpenRouter answers", () => {
  it("does not count a citation link as naming the brand", async () => {
    fetchMock.mockResolvedValue(
      reply("Globex leads ([acme.com](https://acme.com/a)).", [
        {
          type: "url_citation",
          url_citation: { url: "https://acme.com/a", title: "Acme" },
        },
        {
          type: "url_citation",
          url_citation: { url: "https://unused.com/", uncited: true },
        },
      ]),
    );
    const answer = await fetchOpenRouterAnswer(ask);
    expect(answer.text).toContain("acme.com");
    expect(answer.plainText).not.toContain("acme.com");
    expect(answer.plainText).toHaveLength(answer.text.length);
    expect(answer).toMatchObject({
      modelName: "anthropic/claude-haiku-5.5",
      webSearch: true,
      outputTokens: 42,
      citations: [
        { url: "https://acme.com/a", domain: "acme.com", title: "Acme" },
      ],
    });
  });

  it("sends the country in the form each engine accepts", async () => {
    const location = async (engine: "chat_gpt" | "claude") => {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(reply("ok"));
      await fetchOpenRouterAnswer({ ...ask, engine });
      return sentBody();
    };
    expect(await location("chat_gpt")).toMatchObject({
      tools: [{ parameters: { user_location: { country: "VN" } } }],
    });
    expect(await location("claude")).toMatchObject({
      tools: [
        { parameters: { user_location: { timezone: "Asia/Ho_Chi_Minh" } } },
      ],
    });
  });

  it("sends no search tool to Perplexity or when web search is off", async () => {
    fetchMock.mockImplementation(async () => reply("ok"));
    await fetchOpenRouterAnswer({ ...ask, engine: "perplexity" });
    expect(sentBody()).not.toHaveProperty("tools");
    fetchMock.mockClear();
    await fetchOpenRouterAnswer({ ...ask, webSearch: false });
    expect(sentBody()).not.toHaveProperty("tools");
  });

  it.each([
    [
      402,
      { error: { code: 402, message: "No credits" } },
      "DATA_SOURCE_REJECTED",
    ],
    [403, { error: { message: "Key limit exceeded" } }, "DATA_SOURCE_REJECTED"],
    [403, { error: { message: "Input was flagged" } }, "UPSTREAM_UNAVAILABLE"],
    [429, { error: { message: "Slow down" } }, "RATE_LIMITED"],
    [
      200,
      { choices: [{ message: { content: "half" }, error: { code: 502 } }] },
      "UPSTREAM_UNAVAILABLE",
    ],
    [
      200,
      { choices: [{ message: { content: null } }] },
      "UPSTREAM_UNAVAILABLE",
    ],
  ])("fails once on HTTP %i %o", async (status, body, code) => {
    fetchMock.mockResolvedValue(Response.json(body, { status }));
    await expect(fetchOpenRouterAnswer(ask)).rejects.toMatchObject({ code });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
