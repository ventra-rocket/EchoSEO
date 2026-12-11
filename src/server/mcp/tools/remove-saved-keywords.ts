import { z } from "zod";
import { KeywordResearchService } from "@/server/features/keywords/services/KeywordResearchService";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { projectIdSchema } from "@/server/mcp/schemas";
import { removeSavedKeywordsSchema } from "@/types/schemas/keywords";

const inputSchema = {
  projectId: projectIdSchema,
  savedKeywordIds: removeSavedKeywordsSchema.shape.savedKeywordIds.describe(
    "Saved-keyword row IDs to delete (the `id` values returned by list_saved_keywords). Ask the user to confirm before deleting.",
  ),
} as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const removeSavedKeywordsTool = {
  name: "remove_saved_keywords",
  config: {
    title: "Remove saved keywords",
    description:
      "Permanently deletes keywords from a project's saved-keywords list by row ID. Uses no credits — does not call DataForSEO. Only rows in this project are deleted: missing, other-project, and repeated IDs are ignored, and deletedCount reports the rows actually removed. Rank tracking keywords are a separate list and are not affected. Ask the user to confirm before calling.",
    inputSchema,
    outputSchema: {
      projectId: z.string(),
      requested: z.number(),
      deletedCount: z.number(),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
      destructiveHint: true,
      idempotentHint: true,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    const requested = args.savedKeywordIds.length;
    // Same service call as the dashboard's removeSavedKeywords server function;
    // the repository scopes the DELETE to this (already authorized) project.
    const result = await KeywordResearchService.removeSavedKeywords(
      args.projectId,
      { projectId: args.projectId, savedKeywordIds: args.savedKeywordIds },
    );
    return mcpResponse({
      text: `Deleted ${result.deletedCount} of ${requested} requested saved keyword${requested === 1 ? "" : "s"} from project ${args.projectId}.`,
      meta: buildProjectMeta(
        context,
        args.projectId,
        `/p/${args.projectId}/saved`,
      ),
      structuredContent: {
        projectId: args.projectId,
        requested,
        deletedCount: result.deletedCount,
      },
    });
  }),
};
