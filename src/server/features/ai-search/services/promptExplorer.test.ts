import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/server/lib/errors";

const { answer, sources } = vi.hoisted(() => ({
  answer: vi.fn(),
  sources: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: vi.fn() }));
vi.mock("@/server/lib/seo-data", () => ({
  createSeoDataProvider: () => ({ aiSearch: { answer } }),
}));
vi.mock("@/server/lib/seo-data/ai-source", () => ({
  resolveAiEngineSources: sources,
}));
vi.mock("@/server/lib/r2-cache", () => ({
  buildCacheKey: vi.fn(async () => "key"),
  getCached: vi.fn(async () => null),
  setCached: vi.fn(async () => undefined),
}));

import { explorePrompt } from "./promptExplorer";

const customer = {
  userId: "u",
  userEmail: "u@example.com",
  organizationId: "org",
};
const input = {
  projectId: "p",
  prompt: "best crm",
  models: ["chat_gpt" as const, "claude" as const],
  webSearch: true,
};

describe("explorePrompt", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    sources.mockResolvedValue({ chat_gpt: "cloro", claude: "openrouter" });
    answer.mockReset();
  });

  it("keeps the other answers when one source refuses the account", async () => {
    answer.mockImplementation(async (source: string) => {
      if (source === "cloro") throw new AppError("DATA_SOURCE_REJECTED");
      return {
        shown: true,
        text: "Acme",
        plainText: "Acme",
        modelName: null,
        citations: [],
        fanOutQueries: [],
        webSearch: true,
        outputTokens: null,
      };
    });
    const { results } = await explorePrompt(input, customer);
    expect(results).toMatchObject([
      { status: "error", model: "chat_gpt", errorCode: "SOURCE_REJECTED" },
      { status: "success", model: "claude", source: "openrouter" },
    ]);
  });

  it("reports the account failure when no model answered", async () => {
    answer.mockRejectedValue(new AppError("DATA_SOURCE_REJECTED"));
    await expect(explorePrompt(input, customer)).rejects.toMatchObject({
      code: "DATA_SOURCE_REJECTED",
    });
  });

  it("asks nobody for a model without a source", async () => {
    sources.mockResolvedValue({});
    await expect(explorePrompt(input, customer)).rejects.toMatchObject({
      code: "AI_SOURCE_MISSING",
    });
    expect(answer).not.toHaveBeenCalled();
  });
});
