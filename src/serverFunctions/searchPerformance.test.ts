import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  exportSearchPerformanceTable,
  getSearchPerformanceReport,
  getSearchPerformanceStriking,
  getSearchPerformanceTable,
} from "./searchPerformance";
import type { GscPerformanceInput } from "@/server/features/gsc/searchAnalytics";
import {
  GscApiError,
  type GscSearchAnalyticsRow,
} from "@/server/lib/gscClient";
import {
  searchPerformanceInputSchema,
  searchPerformanceStrikingInputSchema,
  searchPerformanceTableInputSchema,
} from "@/types/schemas/search-performance";
const { getPerformance } = vi.hoisted(() => ({
  getPerformance:
    vi.fn<(input: Call) => Promise<{ rows: GscSearchAnalyticsRow[] }>>(),
}));
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscService: { getPerformance },
  GscNotConnectedError: class extends Error {},
  // Mirrors the real classifier: every 403 counts as a grant failure.
  isExpectedGrantFailure: (error: unknown) =>
    error instanceof Error && "status" in error && error.status === 403,
}));
// The API classifier is exercised against the real client; stub only the
// token lookup and Worker-bound auth that do not belong to these report tests.
vi.mock("@/server/features/gsc/gscGrantToken", () => ({
  getGscAccessToken: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ getAuth: vi.fn() }));
vi.mock("@/serverFunctions/middleware", () => ({ requireProjectContext: [] }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware: () => ({
      inputValidator: (parse: (data: unknown) => unknown) => ({
        handler:
          (
            handler: (input: {
              data: unknown;
              context: { projectId: string };
            }) => unknown,
          ) =>
          ({ data }: { data: unknown }) =>
            handler({
              data: parse(data),
              context: { projectId: "authorized-project" },
            }),
      }),
    }),
  }),
}));

type Call = GscPerformanceInput;

function calls(): Call[] {
  return getPerformance.mock.calls.map(([input]) => input);
}

function filterDimensions(call: Call | undefined): string[] {
  return (call?.filters ?? []).map((filter) => filter.dimension);
}

function callFor(dimension: string): Call | undefined {
  return calls().find((call) => call.dimensions?.join() === dimension);
}

const pageFilter = { operator: "contains" as const, expression: "/blog/" };
const queryFilter = { operator: "equals" as const, expression: "EchoSEO" };
const base = {
  projectId: "authorized-project",
  dateRange: "last_28_days" as const,
  scope: "overall" as const,
  device: "MOBILE" as const,
  country: "VNM",
};
describe("Search Performance filters", () => {
  beforeEach(() => {
    getPerformance.mockReset();
    getPerformance.mockResolvedValue({ rows: [] });
  });

  it("reads Google's largest page for striking distance", async () => {
    await getSearchPerformanceStriking({
      data: { ...base, minPosition: 5, maxPosition: 20 },
    });
    expect(callFor("query,page")).toMatchObject({ rowLimit: 25000 });
  });

  it("filters striking distance by the chosen position band and the page's filters", async () => {
    getPerformance.mockResolvedValue({
      rows: [8, 24, 60].map((position) => ({
        keys: [`q${position}`, "https://example.com/"],
        clicks: 1,
        impressions: 10,
        ctr: 0.1,
        position,
      })),
    });
    const result = await getSearchPerformanceStriking({
      data: { ...base, pageFilter, minPosition: 20, maxPosition: null },
    });
    expect(result).toMatchObject({
      connected: true,
      hasMore: false,
      rows: [{ query: "q24" }, { query: "q60" }],
    });
    expect(filterDimensions(callFor("query,page"))).toEqual([
      "device",
      "page",
      "country",
    ]);
  });

  it("rejects an inverted band and search types without query rows", () => {
    const accepts = (input: object) =>
      searchPerformanceStrikingInputSchema.safeParse({
        ...base,
        minPosition: 5,
        maxPosition: 20,
        ...input,
      }).success;
    expect(accepts({})).toBe(true);
    expect(accepts({ minPosition: 21 })).toBe(false);
    expect(accepts({ minPosition: 0 })).toBe(false);
    expect(accepts({ searchType: "discover" })).toBe(false);
    expect(accepts({ scope: "generativeAi" })).toBe(false);
  });

  it("applies page and query filters to every call; the country breakdown omits only country", async () => {
    await getSearchPerformanceReport({
      data: { ...base, pageFilter, queryFilter },
    });
    const full = [
      { dimension: "device", operator: "equals", expression: "MOBILE" },
      { dimension: "page", ...pageFilter },
      { dimension: "query", ...queryFilter },
      { dimension: "country", operator: "equals", expression: "vnm" },
    ];
    const reportCalls = calls();
    // Two totals periods and countries; no brand split under a query filter.
    expect(reportCalls).toHaveLength(3);
    for (const call of reportCalls) {
      expect(call.filters).toEqual(
        call.dimensions?.join() === "country" ? full.slice(0, 3) : full,
      );
    }

    getPerformance.mockClear();
    await getSearchPerformanceTable({
      data: { ...base, pageFilter, queryFilter, dimension: "page", page: 2 },
    });
    await exportSearchPerformanceTable({
      data: { ...base, pageFilter, queryFilter, dimension: "query" },
    });
    expect(calls()[0]).toMatchObject({ filters: full, startRow: 25 });
    expect(calls()[1]).toMatchObject({ filters: full });
  });

  it("never sends a device filter with Discover", async () => {
    await getSearchPerformanceReport({
      data: { ...base, searchType: "discover" },
    });
    await getSearchPerformanceTable({
      data: { ...base, searchType: "discover", dimension: "page" },
    });
    await exportSearchPerformanceTable({
      data: { ...base, searchType: "discover", dimension: "page" },
    });
    expect(calls().length).toBeGreaterThan(0);
    for (const call of calls()) {
      expect(call.type).toBe("discover");
      expect(filterDimensions(call)).not.toContain("device");
    }
  });

  it.each(["discover", "googleNews"] as const)(
    "%s skips the brand split and query filters",
    async (searchType) => {
      const result = await getSearchPerformanceReport({
        data: { ...base, searchType, queryFilter, brand: "BRANDED" },
      });
      expect(callFor("brandedClassification")).toBeUndefined();
      for (const call of calls()) {
        expect(filterDimensions(call)).not.toContain("query");
        expect(filterDimensions(call)).not.toContain("brandedClassification");
      }
      expect(result).toMatchObject({
        connected: true,
        brandClassified: null,
      });
    },
  );

  it("drops the brand filter when a query filter is set", async () => {
    await getSearchPerformanceReport({
      data: { ...base, brand: "NON_BRANDED", queryFilter },
    });
    for (const call of calls()) {
      expect(filterDimensions(call)).not.toContain("brandedClassification");
      expect(filterDimensions(call)).toContain("query");
    }
  });

  it("applies the brand filter and reports whether Google classifies the property", async () => {
    getPerformance.mockImplementation(({ dimensions }) =>
      Promise.resolve({
        rows:
          dimensions?.join() === "brandedClassification"
            ? [
                {
                  keys: ["BRANDED"],
                  clicks: 1,
                  impressions: 2,
                  ctr: 0.5,
                  position: 3,
                },
              ]
            : [],
      }),
    );
    const result = await getSearchPerformanceReport({
      data: { ...base, brand: "BRANDED" },
    });
    expect(filterDimensions(callFor("date"))).toContain(
      "brandedClassification",
    );
    // The split itself is read without its own filter.
    expect(filterDimensions(callFor("brandedClassification"))).not.toContain(
      "brandedClassification",
    );
    expect(result).toMatchObject({ connected: true, brandClassified: true });

    getPerformance.mockResolvedValue({ rows: [] });
    await expect(
      getSearchPerformanceReport({ data: base }),
    ).resolves.toMatchObject({ brandClassified: false });
  });

  it("returns the apiDisabled state when the Search Console API is off", async () => {
    getPerformance.mockRejectedValue(
      new GscApiError(
        403,
        "Search Console API has not been used",
        '{"error":{"status":"PERMISSION_DENIED","details":[{"reason":"SERVICE_DISABLED"}]}}',
      ),
    );
    await expect(getSearchPerformanceReport({ data: base })).resolves.toEqual({
      connected: false,
      apiDisabled: true,
    });
    await expect(
      getSearchPerformanceTable({ data: { ...base, dimension: "query" } }),
    ).resolves.toEqual({ connected: false, apiDisabled: true });

    getPerformance.mockRejectedValue(new GscApiError(403, "Forbidden", ""));
    await expect(getSearchPerformanceReport({ data: base })).resolves.toEqual({
      connected: false,
    });
  });

  it("runs generative AI scope as a page-only report without rank metrics", async () => {
    const report = await getSearchPerformanceReport({
      data: { ...base, scope: "generativeAi" },
    });
    expect(report).toMatchObject({
      connected: true,
      brandClassified: null,
    });
    expect(calls()).toHaveLength(3);
    for (const call of calls()) {
      expect(call.scope).toBe("generativeAi");
      expect(call.dimensions).not.toContain("query");
      expect(call.dimensions).not.toContain("brandedClassification");
      expect(filterDimensions(call)).not.toContain("query");
      expect(filterDimensions(call)).not.toContain("brandedClassification");
    }

    getPerformance.mockClear();
    await getSearchPerformanceTable({
      data: {
        ...base,
        scope: "generativeAi",
        dimension: "page",
        page: 1,
      },
    });
    expect(calls()[0]).toMatchObject({
      scope: "generativeAi",
      dimensions: ["page"],
    });
  });

  it("supports generative AI on web multimodal and rejects query-only options", async () => {
    await getSearchPerformanceReport({
      data: {
        ...base,
        searchType: "webMultimodal",
        scope: "generativeAi",
      },
    });
    expect(calls()).toHaveLength(3);
    expect(calls().every((call) => call.type === "webMultimodal")).toBe(true);
    expect(calls().every((call) => !call.dimensions?.includes("query"))).toBe(
      true,
    );
    expect(
      searchPerformanceInputSchema.safeParse({
        ...base,
        searchType: "webMultimodal",
        queryFilter,
      }).success,
    ).toBe(false);
    expect(
      searchPerformanceTableInputSchema.safeParse({
        ...base,
        searchType: "webMultimodal",
        dimension: "query",
      }).success,
    ).toBe(false);
  });

  it("rejects generative AI requests with unsupported properties or dimensions", () => {
    expect(
      searchPerformanceInputSchema.safeParse({
        ...base,
        scope: "generativeAi",
        searchType: "googleNews",
      }).success,
    ).toBe(false);
    expect(
      searchPerformanceInputSchema.safeParse({
        ...base,
        scope: "generativeAi",
        queryFilter,
      }).success,
    ).toBe(false);
    expect(
      searchPerformanceInputSchema.safeParse({
        ...base,
        scope: "generativeAi",
        searchType: "discover",
        device: "MOBILE",
      }).success,
    ).toBe(false);
    expect(
      searchPerformanceTableInputSchema.safeParse({
        ...base,
        scope: "generativeAi",
        dimension: "query",
      }).success,
    ).toBe(false);
  });

  it("rejects empty, overlong, and unsupported text filters", () => {
    for (const filter of [
      { operator: "contains", expression: "   " },
      { operator: "startsWith", expression: "/blog/" },
      { operator: "contains", expression: "a".repeat(4097) },
    ]) {
      expect(
        searchPerformanceInputSchema.safeParse({ ...base, pageFilter: filter })
          .success,
      ).toBe(false);
      expect(
        searchPerformanceInputSchema.safeParse({ ...base, queryFilter: filter })
          .success,
      ).toBe(false);
    }
  });
});
