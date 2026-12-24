import { createServerFn } from "@tanstack/react-start";
import { disconnectedState } from "@/server/features/gsc/disconnectedState";
import { GscService } from "@/server/features/gsc/services/GscService";
import {
  GSC_API_MAX_ROW_LIMIT,
  resolveDateRange,
  type GscDimension,
  type GscPerformanceFilter,
} from "@/server/features/gsc/searchAnalytics";
import {
  buildStrikingDistanceRows,
  previousPeriod,
  sumSearchTotals,
  toDimensionRows,
} from "@/server/features/gsc/searchPerformanceReport";
import { SearchDropsService } from "@/server/features/search-improvement/SearchDropsService";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  GSC_BRANDED_CLASSIFICATIONS,
  type GscBrandedClassification,
  type GscSearchScope,
} from "@/shared/gsc";
import {
  searchPerformanceInputSchema,
  searchPerformanceStrikingInputSchema,
  searchPerformanceTableExportInputSchema,
  searchPerformanceTableInputSchema,
  type SearchPerformanceType,
} from "@/types/schemas/search-performance";

// dimensions:["date"] returns one row per day; the longest range is ~92 days.
const DAILY_ROW_LIMIT = 200;
const COUNTRY_ROW_LIMIT = 25;
// Export pulls the whole dimension in one shot, capped at GSC's per-call max
// (GSC_MAX_ROW_LIMIT). Large stores get everything up to this ceiling.
const EXPORT_ROW_LIMIT = 1000;

type TextFilter = { operator: "contains" | "equals"; expression: string };

/** Build the GSC filters shared by every call. `omit` drops one dimension's
 *  filter, for the breakdown of that same dimension (so the country dropdown
 *  keeps every option visible while one country is selected). Google rejects a
 *  device filter on Discover, so a device is dropped there. */
function buildGscFilters(
  data: {
    searchType: SearchPerformanceType;
    scope: GscSearchScope;
    device?: string;
    country?: string;
    brand?: GscBrandedClassification;
    pageFilter?: TextFilter;
    queryFilter?: TextFilter;
  },
  omit?: GscDimension,
): GscPerformanceFilter[] {
  const filters: GscPerformanceFilter[] = [];
  if (data.device && data.searchType !== "discover") {
    filters.push({
      dimension: "device",
      operator: "equals",
      expression: data.device,
    });
  }
  if (data.pageFilter) filters.push({ dimension: "page", ...data.pageFilter });
  // Generative AI scope has no query or brand dimensions. Google can't combine
  // the brand split with a query filter, so the query filter takes its place.
  if (data.searchType === "web" && data.scope === "overall") {
    if (data.queryFilter) {
      filters.push({ dimension: "query", ...data.queryFilter });
    } else if (data.brand) {
      filters.push({
        dimension: "brandedClassification",
        operator: "equals",
        expression: data.brand,
      });
    }
  }
  if (data.country) {
    filters.push({
      dimension: "country",
      operator: "equals",
      expression: data.country,
    });
  }
  return omit ? filters.filter((filter) => filter.dimension !== omit) : filters;
}

/**
 * The Search Performance overview: current + previous-period totals and the
 * country list that powers the filter dropdown. Striking distance and the
 * queries/pages tables load separately, so changing the position band or the
 * page never re-reads the totals. All first-party GSC data, free.
 */
export const getSearchPerformanceReport = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => searchPerformanceInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { startDate, endDate } = resolveDateRange({
      dateRange: data.dateRange,
    });
    const prev = previousPeriod(startDate, endDate);
    const projectId = context.projectId;
    const type = data.searchType;
    const scope = data.scope;
    const filters = buildGscFilters(data);

    try {
      const [current, previous, countries, brands] = await Promise.all([
        GscService.getPerformance({
          projectId,
          startDate,
          endDate,
          scope,
          type,
          dimensions: ["date"],
          filters,
          rowLimit: DAILY_ROW_LIMIT,
        }),
        GscService.getPerformance({
          projectId,
          startDate: prev.startDate,
          endDate: prev.endDate,
          type,
          dimensions: ["date"],
          scope,
          filters,
          rowLimit: DAILY_ROW_LIMIT,
        }),
        GscService.getPerformance({
          projectId,
          startDate,
          endDate,
          type,
          scope,
          dimensions: ["country"],
          filters: buildGscFilters(data, "country"),
          rowLimit: COUNTRY_ROW_LIMIT,
        }),
        // Google classifies web queries only, and not under a query filter.
        scope === "overall" && type === "web" && !data.queryFilter
          ? GscService.getPerformance({
              projectId,
              startDate,
              endDate,
              type,
              scope,
              dimensions: ["brandedClassification"],
              filters: buildGscFilters(data, "brandedClassification"),
              rowLimit: GSC_BRANDED_CLASSIFICATIONS.length,
            })
          : null,
      ]);

      return {
        connected: true as const,
        range: {
          startDate,
          endDate,
          prevStartDate: prev.startDate,
          prevEndDate: prev.endDate,
        },
        totals: sumSearchTotals(current.rows),
        prevTotals: sumSearchTotals(previous.rows),
        // One row per day with data, keyed by its date.
        daily: toDimensionRows(current.rows),
        prevDaily: toDimensionRows(previous.rows),
        countries: toDimensionRows(countries.rows),
        // Google returns no rows for properties it doesn't classify by brand;
        // null when the split wasn't asked for (non-web, or a query filter).
        brandClassified: brands ? brands.rows.length > 0 : null,
      };
    } catch (error) {
      const state = disconnectedState(error);
      if (state) return state;
      throw error;
    }
  });

/**
 * Queries whose best-ranking page sits in the chosen position band, under the
 * page's filters. All first-party GSC data, free.
 */
export const getSearchPerformanceStriking = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) =>
    searchPerformanceStrikingInputSchema.parse(data),
  )
  .handler(async ({ data, context }) => {
    const { startDate, endDate } = resolveDateRange({
      dateRange: data.dateRange,
    });

    try {
      const queryPages = await GscService.getPerformance({
        projectId: context.projectId,
        startDate,
        endDate,
        type: data.searchType,
        scope: data.scope,
        dimensions: ["query", "page"],
        filters: buildGscFilters(data),
        // Rows come sorted by clicks; most of the band has none, so read
        // Google's largest page to reach it.
        rowLimit: GSC_API_MAX_ROW_LIMIT,
      });

      return {
        connected: true as const,
        range: { startDate, endDate },
        ...buildStrikingDistanceRows(queryPages.rows, data),
      };
    } catch (error) {
      const state = disconnectedState(error);
      if (state) return state;
      throw error;
    }
  });

/**
 * Pages or queries that lost clicks between the chosen period and the one
 * before it, under the page's filters. All first-party GSC data, free.
 */
export const getSearchPerformanceDrops = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) =>
    searchPerformanceTableExportInputSchema.parse(data),
  )
  .handler(async ({ data, context }) => {
    try {
      return {
        connected: true as const,
        ...(await SearchDropsService.listDrops({
          projectId: context.projectId,
          dimension: data.dimension,
          dateRange: data.dateRange,
          type: data.searchType,
          scope: data.scope,
          filters: buildGscFilters(data),
        })),
      };
    } catch (error) {
      const state = disconnectedState(error);
      if (state) return state;
      throw error;
    }
  });

/**
 * One page of the queries or pages table, paginated server-side against GSC via
 * `startRow` so it scales to large properties. GSC returns no total count, so we
 * fetch one extra row to detect a next page. All first-party GSC data, free.
 */
export const getSearchPerformanceTable = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) =>
    searchPerformanceTableInputSchema.parse(data),
  )
  .handler(async ({ data, context }) => {
    const { startDate, endDate } = resolveDateRange({
      dateRange: data.dateRange,
    });
    const filters = buildGscFilters(data);
    const offset = (data.page - 1) * data.pageSize;

    try {
      const result = await GscService.getPerformance({
        projectId: context.projectId,
        startDate,
        endDate,
        type: data.searchType,
        scope: data.scope,
        dimensions: [data.dimension],
        filters,
        // One extra row tells us whether a further page exists.
        rowLimit: data.pageSize + 1,
        startRow: offset,
      });

      const fetched = toDimensionRows(result.rows);
      const hasNextPage = fetched.length > data.pageSize;
      const rows = hasNextPage ? fetched.slice(0, data.pageSize) : fetched;

      return {
        connected: true as const,
        dimension: data.dimension,
        page: data.page,
        pageSize: data.pageSize,
        hasNextPage,
        // Known only on the last page; a page past the end (no rows, offset
        // > 0) can't tell where the data stopped.
        totalCount:
          !hasNextPage && (offset === 0 || rows.length > 0)
            ? offset + rows.length
            : null,
        rows,
      };
    } catch (error) {
      const state = disconnectedState(error);
      if (state) return state;
      throw error;
    }
  });

/**
 * The full queries/pages dataset for CSV/Sheets export (capped at
 * EXPORT_ROW_LIMIT), rather than only the visible page.
 */
export const exportSearchPerformanceTable = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) =>
    searchPerformanceTableExportInputSchema.parse(data),
  )
  .handler(async ({ data, context }) => {
    const { startDate, endDate } = resolveDateRange({
      dateRange: data.dateRange,
    });
    const filters = buildGscFilters(data);

    const result = await GscService.getPerformance({
      projectId: context.projectId,
      startDate,
      endDate,
      type: data.searchType,
      dimensions: [data.dimension],
      scope: data.scope,
      filters,
      rowLimit: EXPORT_ROW_LIMIT,
    });

    return {
      dimension: data.dimension,
      rows: toDimensionRows(result.rows),
    };
  });
