import { z } from "zod";
import { LocalRankService } from "@/server/features/local-seo/LocalRankService";
import type { LocalRunGrid } from "@/server/features/local-seo/localRunGrid";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import {
  looseObjectOutputSchema,
  optionalMetaOutputSchema,
} from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { projectIdSchema } from "@/server/mcp/schemas";
import { localGridSpanKm, roundDistance } from "@/shared/local-seo";

const inputSchema = {
  projectId: projectIdSchema,
  trackerId: z
    .string()
    .max(64)
    .optional()
    .describe(
      "Local rank tracker ID. If omitted, lists the project's local rank trackers.",
    ),
  runId: z
    .string()
    .max(64)
    .optional()
    .describe(
      "A run of that tracker. Defaults to the newest run that saved results.",
    ),
} as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

/** One row per grid row, north first: ranks, "-" not found, "x" failed. */
function gridRows(
  cells: LocalRunGrid["keywords"][number]["cells"],
  size: number,
) {
  const rows: string[] = [];
  for (let row = 0; row < size; row++) {
    const line = cells
      .filter((cell) => cell.row === row)
      .map((cell) => {
        if (cell.status === "pending") return ".".padStart(3);
        if (cell.status === "failed") return "x".padStart(3);
        return (cell.rank == null ? "-" : String(cell.rank)).padStart(3);
      })
      .join("");
    rows.push(line);
  }
  return rows.join("\n");
}

function describeGrid(grid: LocalRunGrid) {
  const { run } = grid;
  const span = roundDistance(
    localGridSpanKm(run.gridSize, run.spacingKm),
    "km",
  );
  const lines = [
    `Run ${run.id} (${run.status}, ${run.trigger}) started ${run.createdAt}${run.completedAt ? `, finished ${run.completedAt}` : ""}.`,
    `Searched through ${run.source === "brightdata" ? "Bright Data" : "DataForSEO"}.`,
    `Grid ${run.gridSize}×${run.gridSize} across ${span} km centered ${run.latitude},${run.longitude}. Target: ${run.businessName}${run.cid ? ` (cid ${run.cid})` : ""}.`,
  ];
  if (run.error) lines.push(`Stopped early: ${run.error}.`);
  for (const keyword of grid.keywords) {
    const s = keyword.summary;
    lines.push(
      "",
      `Keyword "${keyword.keyword}": found at ${s.found}/${s.completed} points, average rank ${s.averageRank ?? "n/a"}, top-3 share ${s.top3Percent ?? "n/a"}%${s.failed ? `, ${s.failed} failed` : ""}.${s.resultsMax == null ? "" : ` Listings returned per point: ${s.resultsMin === s.resultsMax ? s.resultsMax : `${s.resultsMin} to ${s.resultsMax}`}.`}`,
      gridRows(keyword.cells, run.gridSize),
    );
    const top = keyword.competitors.slice(0, 5);
    if (top.length > 0) {
      lines.push(
        `Top competitors: ${top
          .map((c) => `${c.title} (${c.appearances} pts, avg ${c.averageRank})`)
          .join("; ")}`,
      );
    }
  }
  return lines.join("\n");
}

export const getLocalRankGridTool = {
  name: "get_local_rank_grid",
  config: {
    title: "Get local rank grid",
    description:
      "Read-only access to Google Maps local rank grids tracked in the dashboard. Without `trackerId`, lists the project's local rank trackers. With it, returns one run's grid per keyword: the business's unpaid Maps rank at every point (rows north to south, columns west to east; '-' not in the returned listings, 'x' search failed, '.' pending), average rank over points where it was found, share of points in the top 3, how many listings each point returned (a business ranked below the last one reads as '-'), and the competitors listed at the most points. A tracker with a CID matches only that listing; without one, the exact business name (and website, when set). Uses no credits — reads saved results, no paid search. To run a new check, use the dashboard.",
    inputSchema,
    outputSchema: z.looseObject({
      trackers: z.array(looseObjectOutputSchema).optional(),
      grid: looseObjectOutputSchema.optional(),
      ...optionalMetaOutputSchema,
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    const listPath = `/p/${args.projectId}/local-seo`;
    if (!args.trackerId) {
      const trackers = await LocalRankService.listTrackers(args.projectId);
      const text =
        trackers.length === 0
          ? "No local rank trackers in this project."
          : `Local rank trackers (${trackers.length}):\n` +
            trackers
              .map(
                (t) =>
                  `- ${t.id}  ${t.businessName}  ${t.gridSize}×${t.gridSize}  keywords:${t.keywordCount}  last run:${t.latestRun?.status ?? "never"}`,
              )
              .join("\n");
      return mcpResponse({
        text,
        meta: buildProjectMeta(context, args.projectId, listPath),
        structuredContent: { trackers },
      });
    }

    const trackerPath = `${listPath}/${args.trackerId}`;
    const runId =
      args.runId ??
      (await LocalRankService.getLatestRunId(args.projectId, args.trackerId));
    if (!runId) {
      // Confirms the tracker belongs to the project before saying anything.
      await LocalRankService.getTrackerDetail(args.projectId, args.trackerId);
      return mcpResponse({
        text: `Tracker ${args.trackerId} has no runs yet. Run a check from the dashboard.`,
        meta: buildProjectMeta(context, args.projectId, trackerPath),
      });
    }
    const grid = await LocalRankService.getRunGrid(
      args.projectId,
      args.trackerId,
      runId,
    );
    return mcpResponse({
      text: describeGrid(grid),
      meta: buildProjectMeta(context, args.projectId, trackerPath),
      structuredContent: { grid },
    });
  }),
};
