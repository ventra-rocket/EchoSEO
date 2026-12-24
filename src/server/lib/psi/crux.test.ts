import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCruxPageVitals } from "./crux";

const FULL_METRICS = {
  largest_contentful_paint: { percentiles: { p75: 2100 } },
  cumulative_layout_shift: { percentiles: { p75: "0.12" } },
  interaction_to_next_paint: { percentiles: { p75: 180 } },
  experimental_time_to_first_byte: { percentiles: { p75: 600 } },
};

function stubFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    Response.json(body, { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("fetchCruxPageVitals", () => {
  it("asks for the exact page on phones and keeps CLS unscaled", async () => {
    const fetchMock = stubFetch({ record: { metrics: FULL_METRICS } });

    await expect(
      fetchCruxPageVitals("https://x.test/page", "key"),
    ).resolves.toEqual({ lcpMs: 2100, cls: 0.12, inpMs: 180, ttfbMs: 600 });

    const sent = new Response(fetchMock.mock.calls[0][1]?.body);
    expect(await sent.json()).toEqual({
      url: "https://x.test/page",
      formFactor: "PHONE",
      metrics: [
        "largest_contentful_paint",
        "cumulative_layout_shift",
        "interaction_to_next_paint",
        "experimental_time_to_first_byte",
      ],
    });
  });

  it("returns null when Chrome has no data for the page", async () => {
    stubFetch({ error: { code: 404, status: "NOT_FOUND" } }, 404);
    await expect(
      fetchCruxPageVitals("https://x.test/", "key"),
    ).resolves.toBeNull();
  });

  it("returns null when one of the four metrics is missing", async () => {
    stubFetch({
      record: {
        metrics: { ...FULL_METRICS, interaction_to_next_paint: undefined },
      },
    });
    await expect(
      fetchCruxPageVitals("https://x.test/", "key"),
    ).resolves.toBeNull();
  });

  it("rejects an unreadable value instead of reading it as zero", async () => {
    stubFetch({
      record: {
        metrics: {
          ...FULL_METRICS,
          cumulative_layout_shift: { percentiles: { p75: "" } },
        },
      },
    });
    await expect(
      fetchCruxPageVitals("https://x.test/", "key"),
    ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE" });
  });

  it("names the missing API when Google answers 403", async () => {
    stubFetch({ error: { code: 403 } }, 403);
    await expect(fetchCruxPageVitals("https://x.test/", "key")).rejects.toThrow(
      /403.*Chrome UX Report API enabled/,
    );
  });
});
