import { z } from "zod";
import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import { getLatestResults } from "@/server/features/rank-tracking/services/rankTrackingResults";
import { mcpResponse } from "@/server/mcp/formatters";
import { buildProjectMeta } from "@/server/mcp/context";
import {
  looseObjectOutputSchema,
  optionalMetaOutputSchema,
} from "@/server/mcp/output-schemas";
import { resolveSerpSource } from "@/server/lib/seo-data/serp-source";
import { limitSerpDepth } from "@/shared/serp-source";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import {
  formatMcpTable,
  readPath,
  type McpTableColumn,
} from "@/server/mcp/table";
import { projectIdSchema } from "@/server/mcp/schemas";
import { isProviderAuthFailureMessage } from "@/shared/provider-failure";
import { isUnsupportedLocationRunError } from "@/shared/rank-tracking";
import { scheduleTimeFromConfig } from "@/shared/rank-schedule";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** "weekly, Monday 09:00 (Asia/Ho_Chi_Minh)", or the bare interval. */
function describeRankSchedule(config: RankTrackingConfig): string {
  const time = scheduleTimeFromConfig(config);
  if (!time || config.scheduleInterval === "manual") {
    return config.scheduleInterval;
  }
  const clock = `${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`;
  const day =
    config.scheduleInterval === "weekly" && time.weekday !== null
      ? `${WEEKDAY_NAMES[time.weekday]} `
      : config.scheduleInterval === "monthly"
        ? "last day of the month "
        : "";
  return `${config.scheduleInterval}, ${day}${clock} (${time.timeZone})`;
}

const RANK_RESULT_COLUMNS: McpTableColumn<unknown>[] = [
  { header: "keyword", value: (row) => readPath(row, "keyword") },
  {
    header: "pinned",
    value: (row) => (readPath(row, "pinned") === true ? "yes" : "no"),
  },
  { header: "desktop", value: (row) => readPath(row, "desktop", "position") },
  {
    header: "prev (desktop)",
    value: (row) => readPath(row, "desktop", "previousPosition"),
  },
  { header: "mobile", value: (row) => readPath(row, "mobile", "position") },
  {
    header: "prev (mobile)",
    value: (row) => readPath(row, "mobile", "previousPosition"),
  },
];

const RANK_DEVICES = ["desktop", "mobile"] as const;

/** Added only when some keyword's latest check could not be trusted. */
const UNRELIABLE_CHECK_COLUMN: McpTableColumn<unknown> = {
  header: "unreliable latest check",
  value: (row) =>
    RANK_DEVICES.filter((device) => readPath(row, device, "suspectCheckedAt"))
      .map((device) =>
        readPath(row, device, "checkedAt")
          ? device
          : `${device} (no reliable data)`,
      )
      .join(", ") || null,
};

type LatestRun = {
  status: "pending" | "running" | "completed" | "failed";
  errorMessage: string | null;
  completedAt: string | null;
} | null;

/**
 * The latest run in one line an agent can act on. A failed run gets a cause
 * the agent can do something about, never the provider's raw text; a partial
 * run keeps its stored summary, which names the keywords that got no result.
 */
function formatLatestRun(run: LatestRun): string {
  if (!run) return "Latest run: never";
  if (run.status === "pending" || run.status === "running") {
    return `Latest run: ${run.status}. Positions below are from the last completed check until it finishes.`;
  }
  if (run.status === "failed") {
    if (isUnsupportedLocationRunError(run.errorMessage)) {
      return "Latest run: failed — Google rankings aren't available for this tracker's country. Edit the tracker in the dashboard and choose another country.";
    }
    if (isProviderAuthFailureMessage(run.errorMessage)) {
      return "Latest run: failed — the DataForSEO key is missing or was refused. Check the key in the dashboard settings. Positions below are from the last completed check.";
    }
    return "Latest run: failed — the search data provider didn't return results. Positions below are from the last completed check.";
  }
  const finishedAt = run.completedAt ? ` (${run.completedAt})` : "";
  // A completed run carries an error message only when some keyword/device
  // checks got no result; those keywords keep their previous position.
  if (run.errorMessage) {
    return `Latest run: partial${finishedAt} — ${run.errorMessage.replace(/\.$/, "")}. Keywords without a result in this run show their previous position.`;
  }
  return `Latest run: completed${finishedAt}`;
}

const inputSchema = {
  projectId: projectIdSchema,
  trackerId: z
    .string()
    .optional()
    .describe(
      "Rank tracker config ID. If omitted, lists all rank trackers in the project.",
    ),
} as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const getRankTrackerTool = {
  name: "get_rank_tracker",
  config: {
    title: "Get rank tracker",
    description:
      "Read-only access to rank tracker configs and their latest results. With `trackerId`, returns config + latest snapshot per keyword (with `trackingKeywordId` for get_rank_history; `pinned` keywords are the ones the team pinned to the top and are listed first) and the latest run's status. Without it, lists all trackers in the project; a domain can have one tracker per country and language. A null position means the domain was not found in the results the check returned, which can be fewer than `serpDepth`, so it is not proof the site ranks below it. A `completed` latest run with an `errorMessage` was partial: some checks got no result, and those keywords show their previous position. When a device has `suspectCheckedAt`, Google returned an unusual results page at that time, so its position is from the last reliable check (`checkedAt`), and a null `checkedAt` means there is no reliable position yet; this is not a rank change. Times are UTC unless a schedule names its timezone. Uses no credits — reads from EchoSEO state, no DataForSEO call. For position history use get_rank_history; to trigger a new check, use the dashboard.",
    inputSchema,
    outputSchema: z
      .object({
        configs: z.array(looseObjectOutputSchema).optional(),
        config: looseObjectOutputSchema.optional(),
        results: looseObjectOutputSchema.optional(),
        ...optionalMetaOutputSchema,
      })
      .passthrough(),
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    const source = await resolveSerpSource();
    // The depth checks really read, not a deeper one chosen for another source.
    const withReadDepth = <T extends { serpDepth: number }>(config: T): T => ({
      ...config,
      serpDepth: limitSerpDepth(config.serpDepth, source),
    });
    if (!args.trackerId) {
      const configs = (
        await RankTrackingRepository.getConfigsForProject(args.projectId)
      ).map(withReadDepth);
      const text =
        configs.length === 0
          ? "No rank trackers configured for this project."
          : `Rank trackers (${configs.length}):\n` +
            configs
              .map(
                (c) =>
                  `- ${c.id}  ${c.domain}  loc:${c.locationCode}  lang:${c.languageCode}  schedule:${describeRankSchedule(c)}`,
              )
              .join("\n");
      return mcpResponse({
        text,
        meta: buildProjectMeta(
          context,
          args.projectId,
          `/p/${args.projectId}/rank-tracking`,
        ),
        structuredContent: { configs },
      });
    }

    const stored = await RankTrackingRepository.getConfigById({
      configId: args.trackerId,
      projectId: args.projectId,
    });
    if (!stored) {
      return mcpResponse({
        text: `Rank tracker ${args.trackerId} not found in project ${args.projectId}.`,
        meta: buildProjectMeta(context, args.projectId),
      });
    }
    const config = withReadDepth(stored);
    const [rawResults, latestRun] = await Promise.all([
      getLatestResults(args.trackerId, args.projectId),
      RankTrackingRepository.getLatestRunForConfig(args.trackerId),
    ]);
    // Pinned keywords first, as in the app's keyword table.
    const results = {
      ...rawResults,
      rows: [
        ...rawResults.rows.filter((row) => row.pinned),
        ...rawResults.rows.filter((row) => !row.pinned),
      ],
    };
    const hasUnreliable = results.rows.some((row) =>
      RANK_DEVICES.some((device) => row[device].suspectCheckedAt),
    );
    const text = [
      `Tracker ${config.id} (${config.domain}, loc:${config.locationCode}, lang:${config.languageCode}):`,
      `Schedule: ${describeRankSchedule(config)}, devices: ${config.devices}, depth: ${config.serpDepth}`,
      formatLatestRun(latestRun),
      `Latest result checked at: ${results.run?.lastCheckedAt ?? "never"}`,
      ...(hasUnreliable
        ? [
            "Unreliable latest check: Google returned an unusual results page for those devices, so their positions are from the last reliable check.",
          ]
        : []),
      `Keywords (${results.rows.length}):`,
      results.rows.length === 0
        ? "No keywords tracked yet."
        : formatMcpTable(
            results.rows,
            hasUnreliable
              ? [...RANK_RESULT_COLUMNS, UNRELIABLE_CHECK_COLUMN]
              : RANK_RESULT_COLUMNS,
          ),
    ].join("\n");
    return mcpResponse({
      text,
      meta: buildProjectMeta(
        context,
        args.projectId,
        `/p/${args.projectId}/rank-tracking/${args.trackerId}`,
      ),
      structuredContent: { config, results, latestRun },
    });
  }),
};
