import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchBrightDataMapsListings } from "./maps";

const fetchMock = vi.fn<typeof fetch>();

const search = () =>
  fetchBrightDataMapsListings({
    keyword: "cà phê / trà",
    coordinate: "10.77,106.7,14z",
    languageCode: "vi",
    countryCode: "VN",
  });

function reply(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
) {
  fetchMock.mockResolvedValue(
    new Response(typeof body === "string" ? body : JSON.stringify(body), init),
  );
}

beforeEach(() => {
  vi.stubEnv("BRIGHTDATA_API_KEY", "secret");
  vi.stubEnv("BRIGHTDATA_SERP_ZONE", "serp_zone");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("fetchBrightDataMapsListings", () => {
  it("asks the zone for parsed Maps results at the coordinate", async () => {
    reply({ organic: [] });
    await search();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://ub.api.brightdata.com/request");
    expect(init?.body).toBe(
      JSON.stringify({
        zone: "serp_zone",
        url: "https://www.google.com/maps/search/c%C3%A0%20ph%C3%AA%20%2F%20tr%C3%A0/@10.77,106.7,14z?hl=vi&gl=vn&brd_json=1",
        format: "raw",
        data_format: "parsed_light",
      }),
    );
  });

  it("maps places in order and reads the CID from the feature ID", async () => {
    reply({
      organic: [
        {
          global_rank: 1,
          title: "The White House",
          address: "1600 Pennsylvania Avenue NW, Washington, DC 20500",
          link: "https://www.whitehouse.gov/visit?ref=maps",
          map_id: "0x89b7b7bcdecbb1df:0x715969d86d0b76bf",
          map_id_encoded: "ChIJ37HL3ry3t4kRv3YLbdhpWXE",
          rating: 4.4,
          reviews_cnt: 1280,
        },
        {
          global_rank: 2,
          title: "Linked Only",
          link: "https://www.google.com/goto?url=CAES",
          // Above 2^63, which a JavaScript number would round.
          map_link:
            "https://www.google.com/maps/place/data=!3m1!4b1!4m2!3m1!1s0x89e37742d0f37093:0xbc048b8a744ff75a",
          rating: "n/a",
        },
        { global_rank: 3, title: "No ID" },
      ],
    });

    expect(await search()).toEqual([
      {
        rank: 1,
        title: "The White House",
        cid: "8167675777476425407",
        placeId: "ChIJ37HL3ry3t4kRv3YLbdhpWXE",
        domain: "whitehouse.gov",
        address: "1600 Pennsylvania Avenue NW, Washington, DC 20500",
        rating: 4.4,
        reviews: 1280,
        sponsored: false,
      },
      expect.objectContaining({
        rank: 2,
        cid: "13548107005810440026",
        domain: null,
        rating: null,
      }),
      expect.objectContaining({ rank: 3, cid: null, placeId: null }),
    ]);
  });

  it("marks a sponsored place and gives it no rank", async () => {
    reply({
      organic: [
        { title: "Ad Cafe", map_id: "0x1:0x9", sponsored: true },
        { title: "Acme Cafe", map_id: "0x1:0x7b" },
      ],
    });

    expect(
      (await search()).map((row) => [row.title, row.cid, row.rank]),
    ).toEqual([
      ["Ad Cafe", "9", null],
      ["Acme Cafe", "123", 1],
    ]);
  });

  it("reads an empty list as no results, and anything else as a failure", async () => {
    reply({ organic: [] });
    expect(await search()).toEqual([]);

    for (const body of [
      "<html></html>",
      { general: {} },
      { organic: [{ global_rank: 1 }] },
    ]) {
      reply(body);
      await expect(search()).rejects.toMatchObject({
        code: "UPSTREAM_UNAVAILABLE",
      });
    }
  });

  it.each([
    ["a bad key", { status: 401 }, "DATA_SOURCE_REJECTED"],
    ["an unknown zone", { status: 403 }, "DATA_SOURCE_REJECTED"],
    [
      "a disabled zone",
      {
        headers: {
          "x-brd-status-code": "407",
          "x-brd-err-code": "client_10002",
        },
      },
      "DATA_SOURCE_REJECTED",
    ],
    [
      "a suspended account",
      {
        headers: {
          "x-brd-status-code": "407",
          "x-brd-err-code": "client_10020",
          "x-brd-err-msg": "Account is suspended.",
        },
      },
      "INSUFFICIENT_CREDITS",
    ],
    [
      "one search Google blocked",
      { headers: { "x-brd-status-code": "403" } },
      "UPSTREAM_UNAVAILABLE",
    ],
    [
      "one failed search",
      {
        headers: {
          "x-brd-status-code": "502",
          "x-brd-error-code": "verifying",
        },
      },
      "UPSTREAM_UNAVAILABLE",
    ],
    [
      "a rate limit",
      { status: 429, headers: { "x-brd-error-code": "bucket_rate_limit" } },
      "RATE_LIMITED",
    ],
  ])("reports %s and never repeats the search", async (_name, init, code) => {
    reply("refused", init);
    await expect(search()).rejects.toMatchObject({ code });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
