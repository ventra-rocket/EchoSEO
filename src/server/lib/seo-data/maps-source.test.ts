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

import { resolveMapsSource } from "./maps-source";

const BRIGHTDATA = ["BRIGHTDATA_API_KEY", "BRIGHTDATA_SERP_ZONE"];

function connect(keys: string[], dataforseo: boolean, isHosted = false) {
  env.mockImplementation(async (name: string) =>
    keys.includes(name) ? "value" : undefined,
  );
  access.mockResolvedValue(dataforseo ? "byo" : "unavailable");
  hosted.mockResolvedValue(isHosted);
}

describe("resolveMapsSource", () => {
  beforeEach(() => vi.resetAllMocks());

  it("prefers Bright Data on a self-hosted server", async () => {
    connect(BRIGHTDATA, true);
    expect(await resolveMapsSource("org")).toBe("brightdata");
  });

  it("needs the zone as well as the key", async () => {
    connect(["BRIGHTDATA_API_KEY"], true);
    expect(await resolveMapsSource("org")).toBe("dataforseo");
    connect(["BRIGHTDATA_API_KEY"], false);
    expect(await resolveMapsSource("org")).toBeNull();
  });

  it("never spends the operator's Bright Data key in hosted mode", async () => {
    connect(BRIGHTDATA, true, true);
    expect(await resolveMapsSource("org")).toBe("dataforseo");
    connect(BRIGHTDATA, false, true);
    expect(await resolveMapsSource("org")).toBeNull();
  });
});
