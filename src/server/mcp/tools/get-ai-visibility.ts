import { z } from "zod";
import { getAiVisibilityOverview } from "@/server/features/ai-visibility/aiVisibilityService";
import { mcpResponse } from "@/server/mcp/formatters";
import { buildProjectMeta } from "@/server/mcp/context";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { formatMcpTable } from "@/server/mcp/table";
import { projectIdSchema } from "@/server/mcp/schemas";
import { AI_VISIBILITY_ENGINES } from "@/shared/ai-visibility";
import type {
  AiVisibilityPromptRow,
  AiVisibilityRate,
} from "@/types/schemas/ai-visibility";

const inputSchema = { projectId: projectIdSchema } as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

const rateSchema = z.object({
  completed: z.number(),
  mentioned: z.number(),
  rate: z.number().nullable(),
});

function rateText(rate: AiVisibilityRate | undefined) {
  if (!rate || rate.rate === null) return "—";
  return `${rate.rate}% (${rate.mentioned}/${rate.completed})`;
}

export const getAiVisibilityTool = {
  name: "get_ai_visibility",
  config: {
    title: "Get AI visibility",
    description:
      "Read-only prompt tracking results for a project: how often each AI engine (ChatGPT, Claude, Gemini, Perplexity, Google AI Overview, Google AI Mode) mentions the project's brand when asked its tracked prompts, per prompt and engine, plus the trend over recent runs, each tracked brand's share of mentions (competitors included) and the most cited domains. Rates count completed answers only: prompts for which Google showed no AI Overview are left out. Uses no credits — reads stored EchoSEO results; runs are started from the dashboard.",
    inputSchema,
    outputSchema: z
      .object({
        configured: z.boolean(),
        brand: z.object({ name: z.string(), domain: z.string() }).nullable(),
        overall: rateSchema,
        latestRun: z
          .object({ id: z.string(), status: z.string() })
          .passthrough()
          .nullable(),
        trend: z.array(z.object({ runId: z.string() }).passthrough()),
        prompts: z.array(z.object({ promptId: z.string() }).passthrough()),
        share: z.array(z.object({ domain: z.string() }).passthrough()),
        citedDomains: z.array(z.object({ domain: z.string() }).passthrough()),
      })
      .passthrough(),
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    // Name and domain only seed the defaults of an unconfigured tracker,
    // which this tool reports as not set up instead of showing.
    const overview = await getAiVisibilityOverview({
      id: args.projectId,
      name: "",
      domain: null,
    });
    const meta = buildProjectMeta(
      context,
      args.projectId,
      `/p/${args.projectId}/ai-visibility`,
    );
    const { results } = overview;
    const structuredContent = {
      configured: overview.configured,
      brand: overview.configured
        ? {
            name: overview.settings.brandName,
            domain: overview.settings.brandDomain,
          }
        : null,
      overall: results.overall,
      latestRun: overview.latestRun,
      trend: results.trend,
      prompts: results.prompts,
      share: results.share,
      citedDomains: results.citedDomains,
    };
    if (!overview.configured) {
      return mcpResponse({
        text: "Prompt tracking is not set up for this project. Set the brand and prompts on the AI visibility page in the dashboard.",
        meta,
        structuredContent,
      });
    }

    const engines = AI_VISIBILITY_ENGINES.filter((engine) =>
      overview.settings.engines.includes(engine),
    );
    const text = [
      `AI visibility for ${overview.settings.brandName} (${overview.settings.brandDomain}). Own-brand mention rate over the last ${results.trend.length} run(s): ${rateText(results.overall)}.`,
      overview.latestRun
        ? `Latest run: ${overview.latestRun.status}, started ${overview.latestRun.createdAt} UTC.`
        : "No runs yet.",
      "",
      "Prompts (mention rate per engine; — = no completed answer):",
      results.prompts.length === 0
        ? "No prompts tracked."
        : formatMcpTable<AiVisibilityPromptRow>(results.prompts, [
            { header: "prompt", value: (row) => row.text },
            { header: "topic", value: (row) => row.topic ?? "" },
            ...engines.map((engine) => ({
              header: engine,
              value: (row: AiVisibilityPromptRow) =>
                rateText(row.engines[engine]),
            })),
            {
              header: "competitors named",
              value: (row) => row.competitorsNamed.join(", "),
            },
          ]),
      "",
      "Share of mentions:",
      formatMcpTable(results.share, [
        { header: "brand", value: (row) => row.name },
        { header: "domain", value: (row) => row.domain },
        { header: "answers mentioning", value: (row) => row.mentions },
        { header: "share %", value: (row) => row.sharePct ?? "—" },
      ]),
      "",
      "Most cited domains:",
      results.citedDomains.length === 0
        ? "No citations yet."
        : formatMcpTable(results.citedDomains, [
            { header: "domain", value: (row) => row.domain },
            { header: "answers citing", value: (row) => row.answers },
            { header: "brand", value: (row) => row.brand?.name ?? "" },
          ]),
    ].join("\n");

    return mcpResponse({ text, meta, structuredContent });
  }),
};
