import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hosted: false,
  dataforseo: {
    live: vi.fn(async () => "dataforseo"),
    rankCheck: vi.fn(),
    rankCheckTaskPost: vi.fn(),
    rankCheckTaskGet: vi.fn(async () => "dataforseo"),
    local: vi.fn(),
  },
  cloro: {
    fetchCloroLiveSerp: vi.fn(async () => "cloro"),
    fetchCloroRankCheck: vi.fn(),
    postCloroRankCheckTasks: vi.fn(),
    fetchCloroRankCheckTaskResult: vi.fn(async () => "cloro"),
  },
}));

vi.mock("@/server/lib/dataforseo", () => ({
  createDataforseoClient: () => ({ serp: mocks.dataforseo }),
}));
vi.mock("@/server/lib/cloro/serp", () => mocks.cloro);
vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: async (name: string) => process.env[name] || undefined,
  isHostedServerAuthMode: async () => mocks.hosted,
}));

import { createSeoDataProvider } from "./index";

const provider = () =>
  createSeoDataProvider({
    organizationId: "org-1",
    userEmail: "user@example.com",
    userId: "user-1",
  });
const query = { keyword: "seo", locationCode: 2704, languageCode: "vi" };
const task = {
  taskId: "t-1",
  keywordId: "k-1",
  keyword: "seo",
  targetDomain: "example.com",
};

beforeEach(() => {
  mocks.hosted = false;
  vi.stubEnv("CLORO_API_KEY", "cloro-key");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createSeoDataProvider organic results", () => {
  it("uses Cloro on a self-hosted server that has its key", async () => {
    expect(await provider().serp.live(query)).toBe("cloro");
    vi.stubEnv("CLORO_API_KEY", "");
    expect(await provider().serp.live(query)).toBe("dataforseo");
  });

  it("never lets hosted workspaces spend the operator's Cloro plan", async () => {
    mocks.hosted = true;
    expect(await provider().serp.live(query)).toBe("dataforseo");
  });

  it("collects a queued task from the service that accepted it", async () => {
    // Posted to DataForSEO before the Cloro key was added.
    expect(await provider().serp.rankCheckTaskGet(task)).toBe("dataforseo");
    vi.stubEnv("CLORO_API_KEY", "");
    expect(
      await provider().serp.rankCheckTaskGet({ ...task, provider: "cloro" }),
    ).toBe("cloro");
  });
});
