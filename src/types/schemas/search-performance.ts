import { z } from "zod";
import { GSC_BRANDED_CLASSIFICATIONS } from "@/shared/gsc";

/** Date ranges offered by the Search Performance page. A deliberate subset of
 *  the GSC agent ranges (GSC_DATE_RANGES in searchAnalytics.ts); assignability
 *  to GscDateRange is compiler-checked at the resolveDateRange call site. */
export const SEARCH_PERFORMANCE_RANGES = [
  "last_7_days",
  "last_28_days",
  "last_3_months",
] as const;

/** Search Console reports the page offers. Discover and Google News have no
 *  query dimension and no position, so those views show pages only. */
export const SEARCH_PERFORMANCE_TYPES = [
  "web",
  "discover",
  "googleNews",
] as const;
export type SearchPerformanceType = (typeof SEARCH_PERFORMANCE_TYPES)[number];

export const SEARCH_PERFORMANCE_TEXT_MATCHES = ["contains", "equals"] as const;

// A page or query text filter, applied as a GSC dimension filter.
const textFilterSchema = z
  .object({
    operator: z.enum(SEARCH_PERFORMANCE_TEXT_MATCHES),
    expression: z.string().trim().min(1).max(4096),
  })
  .optional();

/** Device values exactly as the GSC `device` dimension returns/accepts them. */
export const GSC_DEVICES = ["DESKTOP", "MOBILE", "TABLET"] as const;

export type SearchPerformanceDateRange =
  (typeof SEARCH_PERFORMANCE_RANGES)[number];
export type SearchPerformanceDevice = (typeof GSC_DEVICES)[number];

// Shared report/table filters. Spread into each request schema so the overview
// and the paginated table calls always accept the exact same filter surface.
const searchPerformanceFilterShape = {
  projectId: z.string().min(1),
  searchType: z.enum(SEARCH_PERFORMANCE_TYPES).default("web"),
  dateRange: z.enum(SEARCH_PERFORMANCE_RANGES).default("last_28_days"),
  device: z.enum(GSC_DEVICES).optional(),
  // Google's own branded/non-branded split of web queries. It can't be
  // combined with a query filter, so the query filter wins when both are set.
  brand: z.enum(GSC_BRANDED_CLASSIFICATIONS).optional(),
  pageFilter: textFilterSchema,
  queryFilter: textFilterSchema,
  // ISO-3166-1 alpha-3, the code GSC returns in `country` dimension keys.
  country: z
    .string()
    .length(3)
    .transform((value) => value.toLowerCase())
    .optional(),
};

export const searchPerformanceInputSchema = z.object(
  searchPerformanceFilterShape,
);

/** The dimensions that get their own paginated table (query + page). Striking
 *  distance is computed from the overview call and never paginates. */
export const SEARCH_PERFORMANCE_TABLE_DIMENSIONS = ["query", "page"] as const;
export type SearchPerformanceTableDimension =
  (typeof SEARCH_PERFORMANCE_TABLE_DIMENSIONS)[number];

export const SEARCH_PERFORMANCE_PAGE_SIZES = [25, 50, 100] as const;
export const SEARCH_PERFORMANCE_DEFAULT_PAGE_SIZE = 25;

export const searchPerformanceTableInputSchema = z.object({
  ...searchPerformanceFilterShape,
  dimension: z.enum(SEARCH_PERFORMANCE_TABLE_DIMENSIONS),
  page: z.number().int().positive().default(1),
  pageSize: z
    .number()
    .int()
    .refine((value) =>
      (SEARCH_PERFORMANCE_PAGE_SIZES as readonly number[]).includes(value),
    )
    .default(SEARCH_PERFORMANCE_DEFAULT_PAGE_SIZE),
});

/** Export pulls the full dataset (capped) rather than a single page. */
export const searchPerformanceTableExportInputSchema = z.object({
  ...searchPerformanceFilterShape,
  dimension: z.enum(SEARCH_PERFORMANCE_TABLE_DIMENSIONS),
});
