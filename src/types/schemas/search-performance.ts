import { z } from "zod";
import {
  GSC_BRANDED_CLASSIFICATIONS,
  GSC_SEARCH_SCOPES,
  type GscBrandedClassification,
  type GscSearchScope,
} from "@/shared/gsc";

/** Date ranges offered by the Search Performance page. A deliberate subset of
 *  the GSC agent ranges (GSC_DATE_RANGES in searchAnalytics.ts); assignability
 *  to GscDateRange is compiler-checked at the resolveDateRange call site. */
export const SEARCH_PERFORMANCE_RANGES = [
  "last_7_days",
  "last_28_days",
  "last_3_months",
] as const;

/** Discover and Google News have no query dimension or position. */
export const SEARCH_PERFORMANCE_TYPES = [
  "web",
  "webMultimodal",
  "discover",
  "googleNews",
] as const;
/** Performance scopes exposed by Search Analytics. */
export const SEARCH_PERFORMANCE_SCOPES = GSC_SEARCH_SCOPES;
export type SearchPerformanceScope = GscSearchScope;

/** Search types that accept generative AI performance scope. */
const GENERATIVE_AI_SEARCH_TYPES = [
  "web",
  "webMultimodal",
  "discover",
] as const;

export function searchTypeSupportsGenerativeAi(
  searchType: SearchPerformanceType,
) {
  return GENERATIVE_AI_SEARCH_TYPES.some((type) => type === searchType);
}

function effectiveSearchScope(
  searchType: SearchPerformanceType,
  scope?: SearchPerformanceScope,
): SearchPerformanceScope {
  return scope === "generativeAi" && searchTypeSupportsGenerativeAi(searchType)
    ? "generativeAi"
    : "overall";
}

export function searchSupportsQueries(
  searchType: SearchPerformanceType,
  scope?: SearchPerformanceScope,
) {
  return (
    searchType === "web" &&
    effectiveSearchScope(searchType, scope) === "overall"
  );
}

export function searchSupportsPosition(
  searchType: SearchPerformanceType,
  scope?: SearchPerformanceScope,
) {
  return (
    (searchType === "web" || searchType === "webMultimodal") &&
    effectiveSearchScope(searchType, scope) === "overall"
  );
}
export type SearchPerformanceType = (typeof SEARCH_PERFORMANCE_TYPES)[number];

function validateSearchPerformanceScope(
  data: {
    searchType: SearchPerformanceType;
    scope: SearchPerformanceScope;
    device?: SearchPerformanceDevice;
    brand?: GscBrandedClassification;
    queryFilter?: { operator: "contains" | "equals"; expression: string };
    dimension?: SearchPerformanceTableDimension;
  },
  context: z.RefinementCtx,
) {
  if (
    data.searchType === "webMultimodal" &&
    (data.queryFilter || data.brand || data.dimension === "query")
  ) {
    context.addIssue({
      code: "custom",
      path: ["searchType"],
      message: "Web multimodal does not support query filters or rows.",
    });
  }
  if (data.scope !== "generativeAi") return;
  if (!searchTypeSupportsGenerativeAi(data.searchType)) {
    context.addIssue({
      code: "custom",
      path: ["scope"],
      message: "Generative AI scope is not supported for this search type.",
    });
  }
  if (data.queryFilter || data.brand) {
    context.addIssue({
      code: "custom",
      path: ["scope"],
      message: "Generative AI scope does not support query or brand filters.",
    });
  }
  if (data.searchType === "discover" && data.device) {
    context.addIssue({
      code: "custom",
      path: ["device"],
      message: "Discover does not support a device filter.",
    });
  }
  if (data.dimension === "query") {
    context.addIssue({
      code: "custom",
      path: ["dimension"],
      message: "Generative AI scope does not support query rows.",
    });
  }
}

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
  scope: z.enum(SEARCH_PERFORMANCE_SCOPES).default("overall"),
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

export const searchPerformanceInputSchema = z
  .object(searchPerformanceFilterShape)
  .superRefine(validateSearchPerformanceScope);

/** An average-position band, both ends included. A null maximum is open. */
export type PositionRange = { minPosition: number; maxPosition: number | null };

/** "Striking distance": already ranking, not yet in the top spots. */
export const DEFAULT_POSITION_RANGE: PositionRange = {
  minPosition: 5,
  maxPosition: 20,
};

/** Striking-distance rows for the page's filters and a chosen position band. */
export const searchPerformanceStrikingInputSchema = z
  .object({
    ...searchPerformanceFilterShape,
    minPosition: z.number().min(1),
    maxPosition: z.number().min(1).nullable(),
  })
  .superRefine((data, context) => {
    if (!searchSupportsQueries(data.searchType, data.scope)) {
      context.addIssue({
        code: "custom",
        path: ["searchType"],
        message: "Query rows are only available for overall web search.",
      });
    }
    if (data.maxPosition !== null && data.minPosition > data.maxPosition) {
      context.addIssue({
        code: "custom",
        path: ["minPosition"],
        message: "Minimum position must be at most maximum position.",
      });
    }
  });

/** The dimensions that get their own paginated table (query + page). Striking
 *  distance is loaded whole and paginates in the browser. */
export const SEARCH_PERFORMANCE_TABLE_DIMENSIONS = ["query", "page"] as const;
export type SearchPerformanceTableDimension =
  (typeof SEARCH_PERFORMANCE_TABLE_DIMENSIONS)[number];

export const SEARCH_PERFORMANCE_PAGE_SIZES = [25, 50, 100] as const;
export const SEARCH_PERFORMANCE_DEFAULT_PAGE_SIZE = 25;

export const searchPerformanceTableInputSchema = z
  .object({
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
  })
  .superRefine(validateSearchPerformanceScope);

/** Export pulls the full dataset (capped) rather than a single page. */
export const searchPerformanceTableExportInputSchema = z
  .object({
    ...searchPerformanceFilterShape,
    dimension: z.enum(SEARCH_PERFORMANCE_TABLE_DIMENSIONS),
  })
  .superRefine(validateSearchPerformanceScope);
