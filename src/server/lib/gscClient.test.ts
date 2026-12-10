import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getGscAccessToken: vi.fn(),
  fetch: vi.fn<typeof fetch>(),
}));

vi.mock("@/server/features/gsc/gscGrantToken", () => ({
  getGscAccessToken: mocks.getGscAccessToken,
}));

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

describe("gscClient", () => {
  beforeEach(() => {
    mocks.getGscAccessToken.mockReset();
    mocks.getGscAccessToken.mockResolvedValue({
      ok: true,
      accessToken: "tok_123",
    });
    mocks.fetch.mockReset();
    vi.stubGlobal("fetch", mocks.fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists sites with a bearer token", async () => {
    mocks.fetch.mockResolvedValue(
      jsonResponse({
        siteEntry: [{ siteUrl: "https://x/", permissionLevel: "siteOwner" }],
      }),
    );
    const { createGscClient } = await import("./gscClient");
    const sites = await createGscClient({ userId: "u1" }).listSites();

    expect(sites).toHaveLength(1);
    const [url, init] = mocks.fetch.mock.calls[0];
    expect(url).toBe("https://www.googleapis.com/webmasters/v3/sites");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer tok_123" });
  });

  it("encodes the siteUrl in the searchAnalytics path (both property forms)", async () => {
    mocks.fetch.mockImplementation(async () => jsonResponse({ rows: [] }));
    const { createGscClient } = await import("./gscClient");
    const client = createGscClient({ userId: "u1" });

    await client.querySearchAnalytics("sc-domain:example.com", {
      startDate: "2026-01-01",
      endDate: "2026-01-28",
    });
    expect(mocks.fetch.mock.calls[0][0]).toBe(
      "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aexample.com/searchAnalytics/query",
    );

    await client.querySearchAnalytics("https://example.com/", {
      startDate: "2026-01-01",
      endDate: "2026-01-28",
    });
    expect(mocks.fetch.mock.calls[1][0]).toBe(
      "https://www.googleapis.com/webmasters/v3/sites/https%3A%2F%2Fexample.com%2F/searchAnalytics/query",
    );
  });

  it("posts to the URL Inspection endpoint and returns the result", async () => {
    mocks.fetch.mockResolvedValue(
      jsonResponse({
        inspectionResult: {
          indexStatusResult: { verdict: "PASS", coverageState: "Indexed" },
        },
      }),
    );
    const { createGscClient } = await import("./gscClient");
    const result = await createGscClient({ userId: "u1" }).inspectUrl(
      "sc-domain:example.com",
      "https://example.com/post",
      "en-US",
    );

    const [url, init] = mocks.fetch.mock.calls[0];
    expect(url).toBe(
      "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
    );
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer tok_123" });
    const body = init?.body;
    const payload =
      typeof body === "string" ? (JSON.parse(body) as unknown) : null;
    expect(payload).toEqual({
      siteUrl: "sc-domain:example.com",
      inspectionUrl: "https://example.com/post",
      languageCode: "en-US",
    });
    expect(result?.indexStatusResult?.verdict).toBe("PASS");
  });

  it("maps 403 to a no-access GscApiError", async () => {
    mocks.fetch.mockImplementation(async () =>
      jsonResponse({ error: "forbidden" }, 403),
    );
    const { createGscClient, GscApiError } = await import("./gscClient");
    await expect(
      createGscClient({ userId: "u1" }).listSites(),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      createGscClient({ userId: "u1" }).listSites(),
    ).rejects.toBeInstanceOf(GscApiError);
  });

  it("maps 429 to a rate-limit GscApiError", async () => {
    mocks.fetch.mockResolvedValue(jsonResponse({ error: "slow down" }, 429));
    const { createGscClient } = await import("./gscClient");
    await expect(
      createGscClient({ userId: "u1" }).listSites(),
    ).rejects.toMatchObject({ status: 429 });
  });

  it("throws GscTokenError when the grant is revoked", async () => {
    mocks.getGscAccessToken.mockResolvedValue({
      ok: false,
      reason: "revoked",
      detail: "invalid_grant",
    });
    const { createGscClient, GscTokenError } = await import("./gscClient");
    await expect(
      createGscClient({ userId: "u1" }).listSites(),
    ).rejects.toBeInstanceOf(GscTokenError);
  });

  it("reports a stuck token endpoint as an outage, not a revoked grant", async () => {
    // A GscTokenError here would make the site picker unlink a healthy grant.
    mocks.getGscAccessToken.mockResolvedValue({
      ok: false,
      reason: "unavailable",
      timedOut: true,
      detail: "timed out",
    });
    const { createGscClient } = await import("./gscClient");
    await expect(
      createGscClient({ userId: "u1" }).listSites(),
    ).rejects.toMatchObject({ name: "GscApiError", status: 504 });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("reports a failing token endpoint as retryable, not a revoked grant", async () => {
    mocks.getGscAccessToken.mockResolvedValue({
      ok: false,
      reason: "unavailable",
      timedOut: false,
      detail: "token endpoint answered 503",
    });
    const { createGscClient, GscTokenError } = await import("./gscClient");
    const listing = createGscClient({ userId: "u1" }).listSites();
    await expect(listing).rejects.toMatchObject({
      name: "GscApiError",
      status: 502,
    });
    await expect(listing).rejects.not.toBeInstanceOf(GscTokenError);
  });

  it("reports a Search Console call that times out as a retryable outage", async () => {
    mocks.fetch.mockRejectedValue(
      new DOMException("timed out", "TimeoutError"),
    );
    const { createGscClient } = await import("./gscClient");
    await expect(
      createGscClient({ userId: "u1" }).listSites(),
    ).rejects.toMatchObject({ name: "GscApiError", status: 504 });
  });

  it("flags only a SERVICE_DISABLED 403 as a disabled API", async () => {
    const { GscApiError } = await import("./gscClient");
    expect(
      new GscApiError(403, "x", '{"reason":"SERVICE_DISABLED"}').apiDisabled,
    ).toBe(true);
    expect(
      new GscApiError(403, "x", '{"reason":"forbidden"}').apiDisabled,
    ).toBe(false);
    expect(new GscApiError(429, "x", "SERVICE_DISABLED").apiDisabled).toBe(
      false,
    );
  });

  it("mints one token for concurrent calls on the same client", async () => {
    mocks.fetch.mockImplementation(async () => jsonResponse({}));
    const { createGscClient } = await import("./gscClient");
    const client = createGscClient({ userId: "u1" });
    await Promise.all([
      client.inspectUrl("sc-domain:x.com", "https://x.com/a"),
      client.inspectUrl("sc-domain:x.com", "https://x.com/b"),
    ]);
    expect(mocks.getGscAccessToken).toHaveBeenCalledTimes(1);
  });
});
