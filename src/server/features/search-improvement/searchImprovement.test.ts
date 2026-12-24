import { describe, expect, it } from "vitest";
import {
  findCompetingPages,
  findMissingQueries,
  readPage,
  type FetchedPage,
} from "./pageBrief";
import { findDrops, totalsByKey } from "./searchDrops";
import { judgeResult, resultReadyOn, resultWindows } from "./taskResult";
import { detectTrafficDrop } from "./trafficAlert";
import { addDays } from "@/shared/utc-date";

const row = (
  keys: string[],
  clicks: number,
  impressions = clicks * 10,
  position?: number,
) => ({ keys, clicks, impressions, ctr: 0.1, position });

const numbers = (clicks: number, position: number | null) => ({
  clicks,
  impressions: 500,
  position,
});

describe("search drops", () => {
  it("lists only losses larger than chance, biggest first", () => {
    const drops = findDrops(
      [
        row(["/small"], 9, 90, 3),
        row(["/noise"], 100, 1000, 3),
        row(["/fell"], 100, 1000, 3),
        row(["/gone"], 200, 2000, 3),
      ],
      [
        row(["/small"], 0, 90, 3),
        row(["/noise"], 85, 1000, 3),
        row(["/fell"], 60, 990, 4.2),
      ],
      true,
    );
    expect(drops.map((drop) => [drop.key, drop.cause])).toEqual([
      ["/gone", "gone"],
      ["/fell", "ranking"],
    ]);
    expect(drops[0]?.after).toEqual({
      clicks: 0,
      impressions: 0,
      position: null,
    });
  });

  it("does not call a key gone when Google cut the newer list short", () => {
    expect(findDrops([row(["/a"], 200)], [], false)).toEqual([]);
  });

  it("tells fewer impressions from fewer clicks, also without positions", () => {
    const before = [row(["/a"], 100, 1000)];
    expect(findDrops(before, [row(["/a"], 50, 500)], true)[0]?.cause).toBe(
      "demand",
    );
    expect(findDrops(before, [row(["/a"], 50, 980)], true)[0]?.cause).toBe(
      "ctr",
    );
  });

  it("sums a query over its pages and names the page with most clicks", () => {
    const totals = totalsByKey([
      row(["giày", "/a"], 5, 100, 10),
      row(["giày", "/b"], 20, 300, 2),
    ]);
    expect(totals.get("giày")).toEqual({
      clicks: 25,
      impressions: 400,
      position: 4,
      page: "/b",
    });
  });
});

describe("weekly traffic drop", () => {
  const END = "2026-12-20";
  /** Daily clicks from `END` backwards, by weeks ago. */
  const days = (weeks: number[], end = END) =>
    weeks.flatMap((perDay, weeksAgo) =>
      Array.from({ length: 7 }, (_, day) => ({
        date: addDays(end, -(weeksAgo * 7 + day)),
        clicks: perDay,
      })),
    );

  it("reports a week far below the four before it", () => {
    expect(detectTrafficDrop(days([10, 20, 22, 21, 20]), END)).toEqual({
      startDate: "2026-12-14",
      endDate: END,
      clicks: 70,
      usualClicks: 143.5,
    });
  });

  it("stays quiet for small sites, normal swings and young sites", () => {
    expect(detectTrafficDrop(days([0, 2, 2, 2, 2]), END)).toBeNull();
    expect(detectTrafficDrop(days([15, 20, 20, 20, 20]), END)).toBeNull();
    // Already this low one of the weeks before.
    expect(detectTrafficDrop(days([10, 20, 10, 20, 20]), END)).toBeNull();
    expect(detectTrafficDrop(days([10, 20, 20]), END)).toBeNull();
    expect(detectTrafficDrop([], END)).toBeNull();
  });

  it("waits for late data, but not for a site that went silent", () => {
    const late = days([20, 20, 20, 20, 20], addDays(END, -3));
    expect(detectTrafficDrop(late, END)).toBeNull();
    const silent = days([20, 20, 20, 20, 20], addDays(END, -6));
    expect(detectTrafficDrop(silent, END)?.clicks).toBe(20);
  });
});

describe("task result", () => {
  it("compares full weeks on each side, up to four", () => {
    expect(resultWindows("2026-12-01", "2026-12-07")).toBeNull();
    expect(resultWindows("2026-12-01", "2026-12-16")).toEqual({
      days: 14,
      before: { startDate: "2026-11-17", endDate: "2026-11-30" },
      after: { startDate: "2026-12-02", endDate: "2026-12-15" },
    });
    expect(resultWindows("2026-01-01", "2026-12-16")?.days).toBe(28);
    // A date after the last day of data.
    expect(resultWindows("2026-12-18", "2026-12-16")).toBeNull();
    expect(resultReadyOn("2026-12-01", 3)).toBe("2026-12-11");
  });

  const steady = { before: numbers(100, 8), after: numbers(100, 8) };

  it("needs two weeks before it judges", () => {
    const input = { query: steady, page: steady };
    const restOfSite = { before: 1000, after: 1000 };
    expect(judgeResult({ days: 7, ...input, restOfSite })).toBeNull();
    expect(judgeResult({ days: 14, ...input, restOfSite })).toBe("unclear");
  });

  it("does not credit the change with what the whole site gained", () => {
    const page = { before: numbers(100, 8), after: numbers(200, 8) };
    const judge = (after: number) =>
      judgeResult({
        days: 28,
        query: steady,
        page,
        restOfSite: { before: 1000, after },
      });
    expect(judge(1000)).toBe("better");
    expect(judge(2000)).toBe("unclear");
    expect(judge(6000)).toBe("worse");
  });

  it("says mixed when position and clicks disagree", () => {
    expect(
      judgeResult({
        days: 28,
        query: { before: numbers(10, 8), after: numbers(10, 5) },
        page: { before: numbers(200, 8), after: numbers(100, 8) },
        restOfSite: { before: 0, after: 0 },
      }),
    ).toBe("mixed");
  });
});

describe("page brief", () => {
  const URL_ = "https://shop.vn/giay";
  const page = (over: Partial<FetchedPage> = {}): FetchedPage => ({
    html: `<html><head><title>Giày cầu lông chính hãng</title>
      <meta name="robots" content="index, max-image-preview:none"></head>
      <body><h1>Giày thể thao</h1><p>${"Mẫu giày cầu lông mới. ".repeat(20)}</p></body></html>`,
    statusCode: 200,
    finalUrl: URL_,
    robotsHeader: null,
    ...over,
  });
  const results = (fetched: FetchedPage, query = "giay cau long") =>
    Object.fromEntries(
      readPage(URL_, query, fetched).page.checks.map((c) => [c.id, c.result]),
    );

  it("matches a search typed without accents, but not the other way round", () => {
    expect(results(page())).toEqual({
      status: "pass",
      redirect: "pass",
      noindex: "pass",
      canonical: "pass",
      title: "pass",
      h1: "fail",
      description: "fail",
      body: "pass",
    });
    const plain = page({ html: "<title>giay cau long</title>" });
    expect(results(plain, "giày cầu lông").title).toBe("fail");
  });

  it("finds what keeps a page out of the index", () => {
    expect(results(page({ robotsHeader: "googlebot: noindex" })).noindex).toBe(
      "fail",
    );
    const canonical = page({
      html: '<link rel="canonical" href="/khac"><title>x</title>',
    });
    expect(results(canonical).canonical).toBe("fail");
    const broken = page({ html: '<link rel="canonical" href="http://[">' });
    expect(results(broken).canonical).toBe("pass");
  });

  it("does not judge the words of an error page or a page built by scripts", () => {
    const missing = readPage(URL_, "giày", page({ statusCode: 404 }));
    expect(missing.page.checks.map((check) => check.id)).toEqual([
      "status",
      "redirect",
    ]);
    const empty = readPage(URL_, "giày", page({ html: "<div id=app></div>" }));
    expect(empty.page.checks.at(-1)?.result).toBe("unknown");
    expect(empty.covers("bất kỳ")).toBe(true);
  });

  it("lists uncovered queries and pages that really compete", () => {
    const { covers } = readPage(URL_, "giày cầu lông", page());
    expect(
      findMissingQueries(
        [
          row(["giày cầu lông mới"], 1, 90, 5),
          row(["vợt yonex"], 1, 40, 9),
          row(["đế kếp"], 1, 60, 9),
          row(["hiếm gặp"], 0, 2, 9),
        ],
        covers,
      ).map((missing) => missing.query),
    ).toEqual(["đế kếp", "vợt yonex"]);
    expect(
      findCompetingPages(
        [
          row([`${URL_}/`], 9, 100, 5),
          row(["https://shop.vn/blog"], 2, 30, 12),
          row(["https://shop.vn/tag"], 0, 5, 40),
        ],
        URL_,
      ).map((other) => other.page),
    ).toEqual(["https://shop.vn/blog"]);
  });
});
