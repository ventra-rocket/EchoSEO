import { z } from "zod";
import { PageBriefService } from "@/server/features/search-improvement/PageBriefService";
import { SearchDropsService } from "@/server/features/search-improvement/SearchDropsService";
import { SearchTaskService } from "@/server/features/search-improvement/SearchTaskService";
import { GscNotConnectedError } from "@/server/features/gsc/services/GscService";
import { GscApiError, GscTokenError } from "@/server/lib/gscClient";
import {
  connectGscUrl,
  gscErrorResponse,
  missingSelfHostedGoogleClientResponse,
} from "@/server/mcp/gsc-errors";
import { mcpResponse } from "@/server/mcp/formatters";
import { buildProjectMeta } from "@/server/mcp/context";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import {
  withMcpProjectAuth,
  type McpProjectAuthContext,
} from "@/server/mcp/project-auth";
import {
  DEFAULT_LANGUAGE_CODE,
  DEFAULT_LOCATION_CODE,
  languageCodeSchema,
  locationCodeSchema,
  projectIdSchema,
} from "@/server/mcp/schemas";
import { formatMcpTable, type McpTableColumn } from "@/server/mcp/table";
import type { SearchDrop } from "@/shared/search-improvement";
import {
  SEARCH_PERFORMANCE_RANGES,
  SEARCH_PERFORMANCE_TABLE_DIMENSIONS,
} from "@/types/schemas/search-performance";
import { searchPairShape } from "@/types/schemas/search-improvement";

const READ_ONLY = {
  readOnlyHint: true,
  openWorldHint: true,
  destructiveHint: false,
} as const;

/** Returned instead of data when Search Console can't be read. */
const failureOutputSchema = {
  ok: z.boolean().optional(),
  connected: z.boolean().optional(),
  reason: z.string().optional(),
  connectUrl: z.string().optional(),
  setupDocsUrl: z.string().optional(),
} as const;

async function readSearchConsole<T>(
  context: McpProjectAuthContext,
  projectId: string,
  read: () => Promise<T>,
) {
  const blocked = await missingSelfHostedGoogleClientResponse(
    context,
    projectId,
  );
  if (blocked) return { failure: blocked };
  try {
    return { failure: null, result: await read() };
  } catch (error) {
    // Only Search Console's own refusals get its reconnect advice.
    if (
      !(error instanceof GscNotConnectedError) &&
      !(error instanceof GscTokenError) &&
      !(error instanceof GscApiError)
    ) {
      throw error;
    }
    return {
      failure: gscErrorResponse(
        error,
        buildProjectMeta(context, projectId),
        connectGscUrl(context.baseUrl, projectId),
      ),
    };
  }
}

const round = (value: number | null) =>
  value === null ? null : Math.round(value * 10) / 10;

const dropsInputSchema = {
  projectId: projectIdSchema,
  dimension: z
    .enum(SEARCH_PERFORMANCE_TABLE_DIMENSIONS)
    .optional()
    .describe("Compare pages or queries. Default page."),
  dateRange: z
    .enum(SEARCH_PERFORMANCE_RANGES)
    .optional()
    .describe(
      "Period compared with the same number of days before it. Default last_28_days.",
    ),
} as const;

const DROP_COLUMNS: McpTableColumn<SearchDrop>[] = [
  { header: "key", value: (drop) => drop.key },
  { header: "page", value: (drop) => drop.page },
  { header: "clicks before", value: (drop) => drop.before.clicks },
  { header: "clicks after", value: (drop) => drop.after.clicks },
  { header: "impressions before", value: (drop) => drop.before.impressions },
  { header: "impressions after", value: (drop) => drop.after.impressions },
  { header: "position before", value: (drop) => round(drop.before.position) },
  { header: "position after", value: (drop) => round(drop.after.position) },
  { header: "cause", value: (drop) => drop.cause },
];

const searchNumbersSchema = z.object({
  clicks: z.number(),
  impressions: z.number(),
  position: z.number().nullable(),
});
const periodSchema = z.object({ startDate: z.string(), endDate: z.string() });

export const getSearchDropsTool = {
  name: "get_search_drops",
  config: {
    title: "Get search traffic drops (free)",
    description:
      "List the pages or queries of a project that lost clearly more Google clicks than chance explains, comparing a period with the one before it. Free, from the project's own Search Console. cause is what changed most: gone (no longer shown), ranking (position fell by 1 or more), demand (shown less at about the same position), ctr (shown as often, clicked less). It is not a proven reason: seasons and Google updates also move clicks.",
    inputSchema: dropsInputSchema,
    outputSchema: {
      range: periodSchema.optional(),
      previous: periodSchema.optional(),
      drops: z
        .array(
          z
            .object({
              key: z.string(),
              page: z.string().nullable(),
              before: searchNumbersSchema,
              after: searchNumbersSchema,
              cause: z.string(),
            })
            .passthrough(),
        )
        .optional(),
      ...failureOutputSchema,
      ...optionalMetaOutputSchema,
    },
    annotations: READ_ONLY,
  },
  handler: withMcpProjectAuth(
    async (args: z.infer<z.ZodObject<typeof dropsInputSchema>>, context) => {
      const dimension = args.dimension ?? "page";
      const answer = await readSearchConsole(context, args.projectId, () =>
        SearchDropsService.listDrops({
          projectId: args.projectId,
          dimension,
          dateRange: args.dateRange ?? "last_28_days",
        }),
      );
      if (answer.failure) return answer.failure;
      const { result } = answer;
      const { range, previous, drops } = result;
      const period = `${range.startDate} to ${range.endDate} against ${previous.startDate} to ${previous.endDate}`;
      return mcpResponse({
        text:
          drops.length === 0
            ? `No ${dimension} lost clearly more clicks than usual, ${period}.`
            : `${drops.length} ${dimension} rows lost clicks, ${period}.\n${formatMcpTable(drops, DROP_COLUMNS)}`,
        meta: buildProjectMeta(
          context,
          args.projectId,
          `/p/${args.projectId}/search-performance?tab=drops`,
        ),
        structuredContent: { ...result },
      });
    },
  ),
};

function list(title: string, items: string[]): string[] {
  return items.length > 0
    ? [`${title}:`, ...items.map((item) => `- ${item}`)]
    : [];
}

const briefInputSchema = {
  projectId: projectIdSchema,
  pageUrl: searchPairShape.pageUrl.describe(
    "Full URL exactly as Search Console reports it.",
  ),
  query: searchPairShape.query.describe("The search the page should win."),
  locationCode: locationCodeSchema.optional(),
  languageCode: languageCodeSchema.optional(),
} as const;

export const getPageBriefTool = {
  name: "get_page_brief",
  config: {
    title: "Get a page improvement brief (free)",
    description:
      "Check what one page is missing for one search query. Free: reads the live page, the project's Search Console (last 3 months) and Google's suggestions. Returns whether the page can be indexed, whether title, H1, description and text contain the query's words, the page's other queries its text does not cover, other pages of the site that show for the same query, and related questions. Reads the HTML as served and does not run JavaScript. Changes nothing on the site.",
    inputSchema: briefInputSchema,
    outputSchema: {
      pageUrl: z.string(),
      query: z.string(),
      searchData: z.string(),
      page: z
        .object({
          wordCount: z.number(),
          checks: z.array(
            z.object({
              id: z.string(),
              result: z.enum(["pass", "fail", "unknown"]),
              found: z.string().nullable(),
            }),
          ),
        })
        .nullable(),
      missingQueries: z.array(
        z.object({
          query: z.string(),
          impressions: z.number(),
          position: z.number(),
        }),
      ),
      competingPages: z.array(
        z.object({
          page: z.string(),
          impressions: z.number(),
          position: z.number(),
        }),
      ),
      questions: z.array(z.string()),
      ...optionalMetaOutputSchema,
    },
    annotations: READ_ONLY,
  },
  handler: withMcpProjectAuth(
    async (args: z.infer<z.ZodObject<typeof briefInputSchema>>, context) => {
      const brief = await PageBriefService.build({
        projectId: args.projectId,
        organizationId: context.billing.organizationId,
        pageUrl: args.pageUrl,
        query: args.query,
        locationCode: args.locationCode ?? DEFAULT_LOCATION_CODE,
        languageCode: args.languageCode ?? DEFAULT_LANGUAGE_CODE,
      });
      const seen = (row: { impressions: number; position: number }) =>
        `${row.impressions} impressions, position ${round(row.position)}`;
      const lines = [
        `Brief for ${brief.pageUrl} and "${brief.query}".`,
        ...(brief.page
          ? [
              `${brief.page.wordCount} words.`,
              ...list(
                "Checks",
                brief.page.checks.map(
                  (check) =>
                    `${check.id}: ${check.result}${check.found ? ` (${check.found})` : ""}`,
                ),
              ),
            ]
          : ["The page could not be read."]),
        ...(brief.searchData === "ready"
          ? []
          : [`Search Console data is missing (${brief.searchData}).`]),
        ...list(
          "Queries the page shows for but does not mention",
          brief.missingQueries.map((row) => `${row.query}: ${seen(row)}`),
        ),
        ...list(
          "Other pages of the site for the same query",
          brief.competingPages.map((row) => `${row.page}: ${seen(row)}`),
        ),
        ...list("Related questions", brief.questions),
      ];
      return mcpResponse({
        text: lines.join("\n"),
        meta: buildProjectMeta(
          context,
          args.projectId,
          `/p/${args.projectId}/improvements`,
        ),
        structuredContent: { ...brief },
      });
    },
  ),
};

const tasksInputSchema = {
  projectId: projectIdSchema,
  taskId: z
    .string()
    .min(1)
    .max(64)
    .optional()
    .describe(
      "Also measure this task: Search Console numbers before and after its change.",
    ),
} as const;

const taskSchema = z.object({
  id: z.string(),
  pageUrl: z.string(),
  query: z.string(),
  note: z.string().nullable(),
  changedOn: z.string().nullable(),
});

const TASK_COLUMNS: McpTableColumn<z.infer<typeof taskSchema>>[] = [
  { header: "id", value: (task) => task.id },
  { header: "page", value: (task) => task.pageUrl },
  { header: "query", value: (task) => task.query },
  { header: "changed on", value: (task) => task.changedOn },
  { header: "note", value: (task) => task.note },
];

export const getSearchTasksTool = {
  name: "get_search_tasks",
  config: {
    title: "Get page improvement tasks (free)",
    description:
      "List the pages the user is improving for a search query, with the date each change went live. Pass taskId to also compare Search Console before and after that change over up to 28 days a side. verdict needs 14 days of data: better, worse, mixed or unclear, judged from the query's position and the page's clicks against the rest of the site. It is a comparison, not proof that the change caused it. Read-only: tasks are added and dated in the dashboard.",
    inputSchema: tasksInputSchema,
    outputSchema: {
      tasks: z.array(taskSchema).optional(),
      result: z
        .object({ state: z.string() })
        .passthrough()
        .nullable()
        .optional(),
      ...failureOutputSchema,
      ...optionalMetaOutputSchema,
    },
    annotations: READ_ONLY,
  },
  handler: withMcpProjectAuth(
    async (
      { projectId, taskId }: z.infer<z.ZodObject<typeof tasksInputSchema>>,
      context,
    ) => {
      const rows = await SearchTaskService.list(projectId);
      const tasks = rows
        .filter((row) => !taskId || row.id === taskId)
        .map(({ id, pageUrl, query, note, changedOn }) => ({
          id,
          pageUrl,
          query,
          note,
          changedOn,
        }));
      const answer =
        taskId && tasks.length > 0
          ? await readSearchConsole(context, projectId, () =>
              SearchTaskService.readResult(projectId, taskId),
            )
          : null;
      if (answer?.failure) return answer.failure;
      const table =
        tasks.length > 0
          ? formatMcpTable(tasks, TASK_COLUMNS)
          : "No improvement tasks found.";
      const measured = answer
        ? `\n${answer.result ? JSON.stringify(answer.result) : "Not measured: the task has no change date yet."}`
        : "";
      return mcpResponse({
        text: `${table}${measured}`,
        meta: buildProjectMeta(
          context,
          projectId,
          `/p/${projectId}/improvements${taskId ? `/${taskId}` : ""}`,
        ),
        structuredContent: {
          tasks,
          ...(answer ? { result: answer.result } : {}),
        },
      });
    },
  ),
};
