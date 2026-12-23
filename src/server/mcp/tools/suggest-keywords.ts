import { z } from "zod";
import { KeywordIdeasService } from "@/server/features/keyword-ideas/KeywordIdeasService";
import { mcpResponse } from "@/server/mcp/formatters";
import { buildProjectMeta } from "@/server/mcp/context";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import {
  DEFAULT_LANGUAGE_CODE,
  DEFAULT_LOCATION_CODE,
  languageCodeSchema,
  locationCodeSchema,
  projectIdSchema,
} from "@/server/mcp/schemas";
import { formatMcpTable, type McpTableColumn } from "@/server/mcp/table";
import { IDEA_GROUPS, type KeywordIdea } from "@/shared/keyword-ideas";

const inputSchema = {
  projectId: projectIdSchema,
  seed: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .describe("Topic or keyword to expand, in the language people search in."),
  locationCode: locationCodeSchema.optional(),
  languageCode: languageCodeSchema.optional(),
  letters: z
    .boolean()
    .optional()
    .describe(
      "Also look up the seed followed by each letter of the alphabet. Slower, and returns several times more keywords. Default false.",
    ),
} as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

const IDEA_COLUMNS: McpTableColumn<KeywordIdea>[] = [
  { header: "keyword", value: (idea) => idea.keyword },
  { header: "type", value: (idea) => idea.group },
  { header: "impressions", value: (idea) => idea.site?.impressions },
  { header: "clicks", value: (idea) => idea.site?.clicks },
  {
    header: "position",
    value: (idea) =>
      idea.site ? Math.round(idea.site.position * 10) / 10 : null,
  },
];

const SITE_NOTES = {
  not_connected:
    "Search Console is not connected, so the site's own numbers are missing.",
  unavailable:
    "Search Console did not answer, so the site's own numbers are missing.",
} as const;

export const suggestKeywordsTool = {
  name: "suggest_keywords",
  config: {
    title: "Suggest keywords (free)",
    description:
      "Find keyword ideas for one topic from Google autocomplete, joined with the project's own Search Console impressions, clicks and average position over the last 3 months. Free: needs no DataForSEO key and charges no credits, so use it first and use research_keywords only when search volume or difficulty is required. Returns no search volume; suggestion order is not a volume ranking.",
    inputSchema,
    outputSchema: {
      seed: z.string(),
      partial: z.boolean(),
      siteData: z.object({ state: z.string() }).passthrough(),
      ideas: z.array(
        z
          .object({
            keyword: z.string(),
            group: z.enum(IDEA_GROUPS),
            suggested: z.boolean(),
            site: z
              .object({
                clicks: z.number(),
                impressions: z.number(),
                position: z.number(),
              })
              .nullable(),
          })
          .passthrough(),
      ),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    const result = await KeywordIdeasService.explore({
      projectId: args.projectId,
      organizationId: context.billing.organizationId,
      seed: args.seed,
      locationCode: args.locationCode ?? DEFAULT_LOCATION_CODE,
      languageCode: args.languageCode ?? DEFAULT_LANGUAGE_CODE,
      letters: args.letters ?? false,
    });
    const { siteData } = result;
    const notes = [
      siteData.state === "ready"
        ? `Impressions, clicks and position: ${siteData.property}, ${siteData.from} to ${siteData.to}.`
        : SITE_NOTES[siteData.state],
      ...(result.partial
        ? ["Google did not answer every lookup, so ideas are missing."]
        : []),
    ];
    return mcpResponse({
      text: `${result.ideas.length} keyword ideas for "${result.seed}". ${notes.join(" ")}\n${formatMcpTable(result.ideas, IDEA_COLUMNS)}`,
      meta: buildProjectMeta(
        context,
        args.projectId,
        `/p/${args.projectId}/keywords?kwView=ideas`,
      ),
      structuredContent: { ...result },
    });
  }),
};
