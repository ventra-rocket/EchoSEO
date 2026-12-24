import { beforeEach, describe, expect, it, vi } from "vitest";

const { env, hosted, access } = vi.hoisted(() => ({
  env: vi.fn(),
  hosted: vi.fn(),
  access: vi.fn(),
}));

vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: env,
  isHostedServerAuthMode: hosted,
}));
vi.mock("@/server/lib/dataforseo/resolve-credentials", () => ({
  resolveDataforseoCredentials: vi.fn(),
}));
vi.mock("@/server/lib/dataforseo/credential-access-policy", () => ({
  resolveDataforseoCredentialAccess: access,
}));

import { resolveAiEngineSources } from "./ai-source";

function connect(keys: string[], dataforseo = false, isHosted = false) {
  env.mockImplementation(async (name: string) =>
    keys.includes(name) ? "key" : undefined,
  );
  access.mockResolvedValue(dataforseo ? "byo" : "unavailable");
  hosted.mockResolvedValue(isHosted);
}

describe("resolveAiEngineSources", () => {
  beforeEach(() => vi.resetAllMocks());

  it("prefers what the app shows and fills the gaps with the model APIs", async () => {
    connect(["CLORO_API_KEY", "OPENROUTER_API_KEY"], true);
    expect(await resolveAiEngineSources("org")).toEqual({
      chat_gpt: "cloro",
      claude: "openrouter",
      gemini: "cloro",
      perplexity: "openrouter",
      google_ai_overview: "cloro",
      google_ai_mode: "cloro",
    });
  });

  it("asks nothing without a key", async () => {
    connect([]);
    expect(await resolveAiEngineSources("org")).toEqual({});
  });

  it("never spends the operator's keys in hosted mode", async () => {
    connect(["CLORO_API_KEY", "OPENROUTER_API_KEY"], true, true);
    expect(await resolveAiEngineSources("org")).toEqual({
      chat_gpt: "dataforseo",
      claude: "dataforseo",
      gemini: "dataforseo",
      perplexity: "dataforseo",
    });
  });
});
