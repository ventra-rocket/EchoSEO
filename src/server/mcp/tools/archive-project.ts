import { z } from "zod";
import { ProjectService } from "@/server/features/projects/services/ProjectService";
import { mcpResponse } from "@/server/mcp/formatters";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { projectIdSchema } from "@/server/mcp/schemas";
import { buildDashboardUrl } from "@/server/mcp/urls";

const inputSchema = { projectId: projectIdSchema } as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const archiveProjectTool = {
  name: "archive_project",
  config: {
    title: "Archive project",
    description:
      "Archive a project the user no longer needs. It disappears from list_projects, every project-scoped tool refuses it, and its scheduled rank tracking stops; its data is kept. This can be undone: the user can restore it from the Archived section of the Projects page in the dashboard (not over MCP). The organization's only project can't be archived. Uses no credits. Ask the user to confirm before calling.",
    inputSchema,
    outputSchema: {
      projectId: z.string(),
      archived: z.literal(true),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
      destructiveHint: true,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    // Same service call as the dashboard's archiveProject server function:
    // organization scoping, the picked-projects restriction, and the "only
    // project" guard all live in the service.
    await ProjectService.archiveProject(
      {
        organizationId: context.auth.organizationId,
        userId: context.auth.userId,
      },
      { projectId: args.projectId },
    );
    const projectsUrl = buildDashboardUrl(context.baseUrl, "/projects");
    return mcpResponse({
      text: `Archived project ${args.projectId}. The user can restore it from the Projects page: ${projectsUrl}`,
      meta: { url: projectsUrl },
      structuredContent: { projectId: args.projectId, archived: true as const },
    });
  }),
};
