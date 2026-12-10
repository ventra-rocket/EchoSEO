/* eslint-disable max-lines */
import { z } from "zod";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { formatMcpTable, type McpTableColumn } from "@/server/mcp/table";
import { projectIdSchema } from "@/server/mcp/schemas";
import { buildDashboardUrl } from "@/server/mcp/urls";
import { hasSelfHostedGscConfig } from "@/server/features/gsc/oauth-config";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import {
  GscNotConnectedError,
  GscService,
} from "@/server/features/gsc/services/GscService";
import {
  GSC_API_MAX_ROW_LIMIT,
  GSC_DATE_RANGES,
  GSC_DIMENSIONS,
  GSC_FILTER_OPERATORS,
  GSC_GENERATIVE_AI_TYPES,
  GSC_MAX_ROW_LIMIT,
  GSC_SEARCH_TYPES,
  type GscPerformanceInput,
} from "@/server/features/gsc/searchAnalytics";
import {
  GSC_API_DISABLED_MESSAGE,
  GscApiError,
  GscTokenError,
} from "@/server/lib/gscClient";
import {
  GSC_BRANDED_CLASSIFICATIONS,
  GSC_SEARCH_SCOPES,
  GSC_SELF_HOSTED_SETUP_DOCS_URL,
} from "@/shared/gsc";

const TEXT_SUMMARY_ROWS = 15;

type GscPerfRow = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  /** Omitted by Google for type discover and googleNews. */
  position?: number;
};

const GSC_PERF_COLUMNS: McpTableColumn<GscPerfRow>[] = [
  { header: "key", value: (row) => row.keys?.join(" / ") ?? "(total)" },
  { header: "clicks", value: (row) => row.clicks },
  { header: "impressions", value: (row) => row.impressions },
  {
    header: "CTR",
    value: (row) => row.ctr,
    format: (value) =>
      typeof value === "number" ? `${(value * 100).toFixed(1)}%` : "—",
  },
  {
    header: "position",
    value: (row) => row.position,
    format: (value) => (typeof value === "number" ? value.toFixed(1) : "—"),
  },
];

type ProjectAuthContext = {
  auth: { organizationId: string };
  baseUrl: string;
};

function connectGscUrl(baseUrl: string, projectId: string): string {
  return buildDashboardUrl(baseUrl, `/p/${projectId}/settings#search-console`);
}

/** Self-hosted GSC requires the operator to provide a Google OAuth client and
 *  BETTER_AUTH_SECRET. Hosted mode always has both; self-hosted tools return this
 *  setup nudge before attempting a token lookup when either is missing. */
async function missingSelfHostedGoogleClientResponse(
  context: ProjectAuthContext,
  projectId: string,
) {
  const [hosted, configured] = await Promise.all([
    isHostedServerAuthMode(),
    hasSelfHostedGscConfig(),
  ]);
  if (hosted || configured) return null;

  return mcpResponse({
    text: `This self-hosted EchoSEO deployment is not configured for Search Console yet. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and BETTER_AUTH_SECRET, then reconnect Search Console from the project's settings page. Setup docs: ${GSC_SELF_HOSTED_SETUP_DOCS_URL}`,
    meta: buildProjectMeta(context, projectId),
    structuredContent: {
      ok: false,
      connected: false,
      reason: "gsc_oauth_not_configured",
      setupDocsUrl: GSC_SELF_HOSTED_SETUP_DOCS_URL,
    },
  });
}

function invalidRequest(
  meta: ReturnType<typeof buildProjectMeta>,
  message: string,
) {
  return mcpResponse({
    text: message,
    meta,
    structuredContent: { ok: false, reason: "invalid_request" },
  });
}

function describeGscError(error: unknown): string {
  if (error instanceof GscNotConnectedError) {
    return "Search Console is not connected for this project.";
  }
  if (error instanceof GscTokenError) {
    return "The Search Console connection has expired or was revoked. Reconnect it to continue.";
  }
  if (error instanceof GscApiError) {
    return error.apiDisabled
      ? `${GSC_API_DISABLED_MESSAGE} Setup docs: ${GSC_SELF_HOSTED_SETUP_DOCS_URL}`
      : error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

/** Shared failure answer for both tools. A disabled API gets no reconnect
 *  link: only the deployment's operator can fix it, and pointing the agent at
 *  a reconnect would send the user through a consent screen that can't help. */
function gscErrorResponse(
  error: unknown,
  meta: ReturnType<typeof buildProjectMeta>,
  connectUrl: string,
) {
  const isNotConnected = error instanceof GscNotConnectedError;
  const apiDisabled = error instanceof GscApiError && error.apiDisabled;
  const hint = isNotConnected
    ? ` Connect it here: ${connectUrl}`
    : apiDisabled
      ? ""
      : ` (reconnect at ${connectUrl})`;
  return mcpResponse({
    text: `${describeGscError(error)}${hint}`,
    meta,
    structuredContent: {
      ok: false,
      reason: isNotConnected
        ? "not_connected"
        : apiDisabled
          ? "gsc_api_disabled"
          : "api_error",
      ...(apiDisabled
        ? { setupDocsUrl: GSC_SELF_HOSTED_SETUP_DOCS_URL }
        : { connectUrl }),
    },
  });
}

// ---------------------------------------------------------------------------
// get_search_console_performance
// ---------------------------------------------------------------------------

// 250 rows fits comfortably inside one tool result; the agent opts into more
// with `rowLimit` or paginates with `startRow`. The dashboard keeps its own
// default (GSC_DEFAULT_ROW_LIMIT).
const MCP_DEFAULT_ROW_LIMIT = 250;

type MetricFilter = {
  minPosition?: number;
  maxPosition?: number;
  minImpressions?: number;
};

function pickMetricFilter(args: MetricFilter): MetricFilter | null {
  const { minPosition, maxPosition, minImpressions } = args;
  if (
    minPosition === undefined &&
    maxPosition === undefined &&
    minImpressions === undefined
  ) {
    return null;
  }
  return { minPosition, maxPosition, minImpressions };
}

function matchesMetricFilter(row: GscPerfRow, filter: MetricFilter): boolean {
  if (
    filter.minImpressions !== undefined &&
    row.impressions < filter.minImpressions
  ) {
    return false;
  }
  // A row Google reports without a position (Discover, Google News) can't
  // satisfy a position bound.
  if (
    filter.minPosition !== undefined &&
    (row.position === undefined || row.position < filter.minPosition)
  ) {
    return false;
  }
  if (
    filter.maxPosition !== undefined &&
    (row.position === undefined || row.position > filter.maxPosition)
  ) {
    return false;
  }
  return true;
}

// Google returns full-precision floats (0.041237113402061855); four decimals of
// CTR and one of position is all anyone reads, and trims ~40 bytes per row.
function roundMetrics<T extends GscPerfRow>(row: T): T {
  return {
    ...row,
    ctr: Math.round(row.ctr * 10_000) / 10_000,
    ...(row.position === undefined
      ? {}
      : { position: Math.round(row.position * 10) / 10 }),
  };
}

const filterSchema = z.object({
  dimension: z.enum(GSC_DIMENSIONS),
  operator: z.enum(GSC_FILTER_OPERATORS).default("equals"),
  expression: z.string().min(1),
});

const perfInputSchema = {
  projectId: projectIdSchema,
  dimensions: z
    .array(z.enum(GSC_DIMENSIONS))
    .min(1)
    .max(4)
    .optional()
    .describe(
      "Group rows by these dimensions. Default ['query']. Use ['page'] for top pages, ['query','page'] to map queries to pages / spot cannibalization, ['date'] for a time series, ['brandedClassification'] for Google's branded vs non-branded split.",
    ),
  dateRange: z
    .enum(GSC_DATE_RANGES)
    .optional()
    .describe(
      "Convenience window (default last_28_days). End is set ~3 days back for GSC data lag. Ignored if startDate+endDate are given. Max lookback is 16 months.",
    ),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Explicit start (YYYY-MM-DD, Pacific Time). Use with endDate."),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Explicit end (YYYY-MM-DD, Pacific Time). Use with startDate."),
  filters: z
    .array(filterSchema)
    .max(5)
    .optional()
    .describe(
      "AND-combined filters. To get the queries for one page: [{dimension:'page',operator:'equals',expression:'https://example.com/post'}] with dimensions ['query']. For branded or non-branded queries only: {dimension:'brandedClassification',operator:'equals',expression:'BRANDED' or 'NON_BRANDED'}; Google can't combine that with a query filter.",
    ),
  rowLimit: z
    .number()
    .int()
    .min(1)
    .max(GSC_MAX_ROW_LIMIT)
    .optional()
    .describe(
      `Rows per call (default ${MCP_DEFAULT_ROW_LIMIT}, max ${GSC_MAX_ROW_LIMIT}). GSC sorts by clicks desc; paginate with startRow when hasMore is true.`,
    ),
  startRow: z.number().int().min(0).optional().describe("Pagination offset."),
  minPosition: z
    .number()
    .min(1)
    .optional()
    .describe(
      "Keep rows with average position >= this. For 'striking distance' queries use minPosition 5, maxPosition 20, minImpressions 50.",
    ),
  maxPosition: z
    .number()
    .min(1)
    .optional()
    .describe("Keep rows with average position <= this."),
  minImpressions: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Keep rows with at least this many impressions."),
  type: z
    .enum(GSC_SEARCH_TYPES)
    .optional()
    .describe(
      "Search type (default web). discover and googleNews report no position or query dimension; webMultimodal has no query dimension.",
    ),
  scope: z
    .enum(GSC_SEARCH_SCOPES)
    .optional()
    .describe(
      "Performance scope: overall (default, includes AI Search) or generativeAi (AI Overviews, AI Mode, and eligible Discover features only). Supported for web, webMultimodal, and discover. Google omits query, brandedClassification, searchAppearance, and average position for this scope; if dimensions are omitted, rows group by page.",
    ),
  dataState: z
    .enum(["all", "final"])
    .optional()
    .describe("'all' (default) includes fresh/incomplete recent data."),
} as const;

type PerfArgs = z.infer<z.ZodObject<typeof perfInputSchema>>;

function isUnsupportedGenerativeAiDimension(dimension: string) {
  return (
    dimension === "query" ||
    dimension === "brandedClassification" ||
    dimension === "searchAppearance"
  );
}

function validatePerformanceArgs(args: PerfArgs): string | undefined {
  const dimensions = args.dimensions ?? [];
  const filters = args.filters ?? [];
  if (dimensions.includes("searchAppearance") && dimensions.length > 1) {
    return "searchAppearance must be the only dimension when used.";
  }
  if (Boolean(args.startDate) !== Boolean(args.endDate)) {
    return "Provide both startDate and endDate, or neither (use dateRange instead).";
  }
  const brandFilters = filters.filter(
    (filter) => filter.dimension === "brandedClassification",
  );
  if (
    brandFilters.some(
      (filter) =>
        filter.operator !== "equals" ||
        !GSC_BRANDED_CLASSIFICATIONS.some(
          (value) => value === filter.expression,
        ),
    )
  ) {
    return "Filter brandedClassification with operator 'equals' and expression 'BRANDED' or 'NON_BRANDED'.";
  }
  if (
    (brandFilters.length > 0 || dimensions.includes("brandedClassification")) &&
    filters.some((filter) => filter.dimension === "query")
  ) {
    return "Google can't combine brandedClassification with a query filter in one request. Drop one of them.";
  }
  const type = args.type ?? "web";
  if (
    type === "webMultimodal" &&
    (dimensions.includes("query") ||
      filters.some((filter) => filter.dimension === "query"))
  ) {
    return "Search type 'webMultimodal' does not support the query dimension.";
  }
  if (args.scope !== "generativeAi") return;
  if (!GSC_GENERATIVE_AI_TYPES.some((supported) => supported === type)) {
    return "scope 'generativeAi' is only supported for type 'web', 'webMultimodal', or 'discover'.";
  }
  if (
    dimensions.some(isUnsupportedGenerativeAiDimension) ||
    filters.some((filter) =>
      isUnsupportedGenerativeAiDimension(filter.dimension),
    )
  ) {
    return "scope 'generativeAi' does not support query, brandedClassification, or searchAppearance. Group or filter by page, country, device (Search only), or date.";
  }
  if (args.minPosition !== undefined || args.maxPosition !== undefined) {
    return "Google omits average position for scope 'generativeAi', so minPosition and maxPosition cannot be used.";
  }
  if (
    type === "discover" &&
    (dimensions.includes("device") ||
      filters.some((filter) => filter.dimension === "device"))
  ) {
    return "Discover does not support the device dimension or filter.";
  }
}

export const getSearchConsolePerformanceTool = {
  name: "get_search_console_performance",
  config: {
    title: "Get Google Search Console performance",
    description: `Query the connected Search Console property's Search Analytics: clicks, impressions, CTR, and average position by query/page/country/device/date/brandedClassification. First-party data — use it for what already ranks, near-ranking queries, and pages with real demand. Google sorts by clicks and can't filter by position, so minPosition/maxPosition/minImpressions are applied server-side over the top ${GSC_API_MAX_ROW_LIMIT} rows of the window — use them instead of fetching everything. ctr is a 0-1 fraction; position is a 1-based average, omitted for type discover/googleNews or generativeAi scope; webMultimodal has no query dimension. Dates are Pacific Time; the last ~3 days may be incomplete. Use scope generativeAi only with web, webMultimodal, or discover, and group by page/date/country (no queries or position). Read-only; uses no credits.`,
    inputSchema: perfInputSchema,
    outputSchema: {
      ok: z.boolean(),
      reason: z.string().optional(),
      connectUrl: z.string().optional(),
      setupDocsUrl: z.string().optional(),
      siteUrl: z.string().optional(),
      startDate: z.string().optional(),
      scope: z.enum(GSC_SEARCH_SCOPES).optional(),
      endDate: z.string().optional(),
      dimensions: z.array(z.string()).optional(),
      rowCount: z.number().optional(),
      rows: z
        .array(
          z
            .object({
              keys: z.array(z.string()).optional(),
              clicks: z.number(),
              impressions: z.number(),
              ctr: z.number(),
              position: z.number().optional(),
            })
            .passthrough(),
        )
        .optional(),
      hasMore: z.boolean().optional(),
      nextStartRow: z.number().optional(),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: PerfArgs, context) => {
    const blocked = await missingSelfHostedGoogleClientResponse(
      context,
      args.projectId,
    );
    if (blocked) return blocked;

    const connectUrl = connectGscUrl(context.baseUrl, args.projectId);
    const meta = buildProjectMeta(
      context,
      args.projectId,
      `/p/${args.projectId}/settings`,
    );

    const validationError = validatePerformanceArgs(args);
    if (validationError) return invalidRequest(meta, validationError);

    try {
      const requestedLimit = args.rowLimit ?? MCP_DEFAULT_ROW_LIMIT;
      const metricFilter = pickMetricFilter(args);
      // Google can't filter by position or impressions and sorts by clicks, so
      // with a metric filter we fetch its largest page (where the low-click
      // matches live) and filter here; fetched == returned otherwise.
      const fetchLimit = metricFilter ? GSC_API_MAX_ROW_LIMIT : requestedLimit;
      const result = await GscService.getPerformance({
        projectId: args.projectId,
        dimensions: args.dimensions,
        dateRange: args.dateRange,
        startDate: args.startDate,
        endDate: args.endDate,
        filters: args.filters,
        rowLimit: fetchLimit,
        startRow: args.startRow,
        type: args.type,
        dataState: args.dataState,
        scope: args.scope,
      } satisfies GscPerformanceInput);
      const dimensions = result.request.dimensions ?? ["query"];
      const startRow = result.request.startRow ?? 0;
      // Without a metric filter rowLimit is the agent's own (<= the schema
      // cap), so fetched == returned.
      const fetched = result.rows;
      const kept = metricFilter
        ? fetched.filter((row) => matchesMetricFilter(row, metricFilter))
        : fetched;
      const rows = kept.slice(0, requestedLimit).map(roundMetrics);
      // Pagination stays in Google's row space: the next page starts right
      // after the last row returned, which can be well past rows.length when a
      // metric filter dropped rows before it.
      const lastReturned = kept[rows.length - 1];
      const truncated = kept.length > rows.length;
      const hasMore = truncated || fetched.length >= fetchLimit;
      const nextStartRow =
        truncated && lastReturned
          ? startRow + fetched.indexOf(lastReturned) + 1
          : startRow + fetched.length;

      const filterText = metricFilter
        ? ` · filtered ${fetched.length} rows → ${kept.length}`
        : "";
      const scopeText =
        result.request.scope === "generativeAi" ? " · generativeAi" : "";
      const header =
        `${result.siteUrl}${scopeText} · ${dimensions.join("+")} · ${result.request.startDate}→${result.request.endDate} · ` +
        `${rows.length} row${rows.length === 1 ? "" : "s"}${filterText}${hasMore ? " (more available — paginate with startRow)" : ""}`;
      const text =
        rows.length > 0
          ? `${header}\n${formatMcpTable(rows, GSC_PERF_COLUMNS)}`
          : `${header}\nNo rows for this query/date range.`;

      return mcpResponse({
        text,
        meta,
        structuredContent: {
          ok: true,
          siteUrl: result.siteUrl,
          startDate: result.request.startDate,
          ...(result.request.scope ? { scope: result.request.scope } : {}),
          endDate: result.request.endDate,
          dimensions,
          rowCount: rows.length,
          rows,
          hasMore,
          nextStartRow: hasMore ? nextStartRow : undefined,
        },
      });
    } catch (error) {
      return gscErrorResponse(error, meta, connectUrl);
    }
  }),
};

// ---------------------------------------------------------------------------
// inspect_urls
// ---------------------------------------------------------------------------

const inspectInputSchema = {
  projectId: projectIdSchema,
  urls: z
    .array(z.string().url())
    .min(1)
    .max(10)
    .describe(
      "1–10 absolute URLs to inspect. Each must belong to the connected property.",
    ),
  languageCode: z
    .string()
    .optional()
    .describe("BCP-47 language for the inspection result (e.g. 'en-US')."),
} as const;

type InspectArgs = z.infer<z.ZodObject<typeof inspectInputSchema>>;

export const inspectUrlsTool = {
  name: "inspect_urls",
  config: {
    title: "Inspect URLs in Google Search Console",
    description:
      "Run Google Search Console's URL Inspection on up to 10 URLs of the connected property: index/coverage state, last crawl time, Google-selected vs declared canonical, and mobile/rich-results verdicts. Use it to answer 'is this page indexed? why not?'. Per-URL failures are reported inline. Read-only; uses no credits.",
    inputSchema: inspectInputSchema,
    outputSchema: {
      ok: z.boolean(),
      reason: z.string().optional(),
      connectUrl: z.string().optional(),
      setupDocsUrl: z.string().optional(),
      siteUrl: z.string().optional(),
      results: z
        .array(
          z
            .object({
              url: z.string(),
              result: z.unknown().nullable().optional(),
              error: z.string().optional(),
            })
            .passthrough(),
        )
        .optional(),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: InspectArgs, context) => {
    const blocked = await missingSelfHostedGoogleClientResponse(
      context,
      args.projectId,
    );
    if (blocked) return blocked;

    const connectUrl = connectGscUrl(context.baseUrl, args.projectId);
    const meta = buildProjectMeta(
      context,
      args.projectId,
      `/p/${args.projectId}/settings`,
    );

    try {
      const { siteUrl, results } = await GscService.inspectUrls({
        projectId: args.projectId,
        urls: args.urls,
        languageCode: args.languageCode,
      });

      const summaryLines = results.slice(0, TEXT_SUMMARY_ROWS).map((r) => {
        if (r.error) return `  ${r.url} — error: ${r.error}`;
        const index = r.result?.indexStatusResult;
        const verdict = index?.verdict ?? "UNKNOWN";
        const coverage = index?.coverageState ?? "—";
        const canonical = index?.googleCanonical
          ? `, google-canonical ${index.googleCanonical}`
          : "";
        return `  ${r.url} — ${verdict}: ${coverage}${canonical}`;
      });
      const text =
        `${siteUrl} · inspected ${results.length} URL${results.length === 1 ? "" : "s"}\n` +
        summaryLines.join("\n");

      return mcpResponse({
        text,
        meta,
        structuredContent: { ok: true, siteUrl, results },
      });
    } catch (error) {
      return gscErrorResponse(error, meta, connectUrl);
    }
  }),
};
