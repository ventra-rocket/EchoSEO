import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/runtime-env", () => ({
  getRequiredEnvValue: async () => "cloro-key",
}));

import { fetchCloroAnswer } from "@/server/lib/cloro/ai-answer";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function sent() {
  const [url, init] = fetchMock.mock.calls[0];
  const body: unknown =
    typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
  return { url, body };
}

const ask = { prompt: "giày cầu lông nào tốt", webSearch: true } as const;
const LONG_TEXT = "Bitis và Yonex đều có giày cầu lông tốt. ".repeat(8).trim();

describe("Cloro AI answers", () => {
  it("returns the words for matching and the markdown for display", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        success: true,
        result: {
          text: LONG_TEXT,
          markdown: `**${LONG_TEXT}** [Juno](https://juno.vn/a)`,
          model: null,
          sources: [
            {
              position: 1,
              url: "https://juno.vn/a?utm_source=chatgpt.com",
              label: "Juno",
            },
            { position: 2, url: "javascript:alert(1)", label: "x" },
          ],
          citationPills: [
            { url: "https://juno.vn/a", label: "Juno again" },
            { url: "https://yonex.com/#:~:text=shoes", label: "Yonex" },
          ],
          searchQueries: ["best badminton shoes"],
        },
      }),
    );

    const answer = await fetchCloroAnswer({
      ...ask,
      engine: "chat_gpt",
      countryCode: "VN",
    });

    expect(sent()).toEqual({
      url: "https://api.cloro.dev/v1/monitor/chatgpt",
      body: {
        prompt: ask.prompt,
        country: "VN",
        include: { markdown: true, searchQueries: true },
      },
    });
    expect(answer.plainText).toBe(LONG_TEXT);
    expect(answer.text).toContain("[Juno]");
    expect(answer.citations).toEqual([
      { url: "https://juno.vn/a", domain: "juno.vn", title: "Juno" },
      { url: "https://yonex.com/", domain: "yonex.com", title: "Yonex" },
    ]);
    expect(answer.fanOutQueries).toEqual(["best badminton shoes"]);
  });

  it.each([{ organicResults: [] }, { aioverview: null }, { aioverview: {} }])(
    "reports a search without AI Overview as not shown (%o)",
    async (result) => {
      fetchMock.mockResolvedValue(Response.json({ success: true, result }));
      const answer = await fetchCloroAnswer({
        ...ask,
        engine: "google_ai_overview",
      });
      expect(answer).toMatchObject({ shown: false, text: "", citations: [] });
      expect(sent()).toEqual({
        url: "https://api.cloro.dev/v1/monitor/google",
        body: {
          query: ask.prompt,
          country: "US",
          include: { aioverview: { markdown: true } },
        },
      });
    },
  );

  it("does not take a stock refusal for an answer", async () => {
    fetchMock.mockImplementation(async () =>
      Response.json({
        success: true,
        result: { text: "Tôi không thể giúp việc này.", sources: [] },
      }),
    );
    await expect(
      fetchCloroAnswer({ ...ask, engine: "gemini" }),
    ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE" });
    // Without web search a short answer without sources is normal.
    const answer = await fetchCloroAnswer({
      ...ask,
      engine: "chat_gpt",
      webSearch: false,
    });
    expect(answer.text).toBe("Tôi không thể giúp việc này.");
  });

  it("says when the account is out of credits, without asking again", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { code: "INSUFFICIENT_CREDITS", message: "No credits" } },
        { status: 403 },
      ),
    );
    await expect(
      fetchCloroAnswer({ ...ask, engine: "google_ai_mode" }),
    ).rejects.toMatchObject({ code: "DATA_SOURCE_REJECTED" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
