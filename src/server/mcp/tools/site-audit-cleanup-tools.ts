import { z } from "zod";
import { AuditService } from "@/server/features/audit/services/AuditService";
import { getServerAuthMode } from "@/server/lib/runtime-env";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { projectIdSchema } from "@/server/mcp/schemas";
import { formatMcpTable, type McpTableColumn } from "@/server/mcp/table";

const auditRowSchema = z
  .object({
    id: z.string(),
    startUrl: z.string(),
    status: z.string(),
    pagesCrawled: z.number(),
    pagesTotal: z.number(),
    ranLighthouse: z.boolean(),
    startedAt: z.string(),
    completedAt: z.string().nullable(),
  })
  .passthrough();

type AuditHistoryRow = z.infer<typeof auditRowSchema>;

const AUDIT_COLUMNS: McpTableColumn<AuditHistoryRow>[] = [
  { header: "id", value: (audit) => audit.id },
  { header: "url", value: (audit) => audit.startUrl },
  { header: "status", value: (audit) => audit.status },
  { header: "pages", value: (audit) => audit.pagesCrawled },
  { header: "started", value: (audit) => audit.startedAt },
  { header: "completed", value: (audit) => audit.completedAt },
];

// ─── list_site_audits ───────────────────────────────────────────────────────

const listInputSchema = { projectId: projectIdSchema } as const;

export const listSiteAuditsTool = {
  name: "list_site_audits",
  config: {
    title: "List site audits",
    description:
      "Lists this project's site audits with IDs, start URLs, status, page counts, and dates, newest first. Uses no credits. Use it to find an older audit to read or delete; get_audit_status without an auditId only reads the newest audit.",
    inputSchema: listInputSchema,
    outputSchema: {
      audits: z.array(auditRowSchema),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(
    async (args: z.infer<z.ZodObject<typeof listInputSchema>>, context) => {
      const audits = await AuditService.getHistory(args.projectId);
      return mcpResponse({
        text: audits.length
          ? `${audits.length} site audit${audits.length === 1 ? "" : "s"}, newest first:\n${formatMcpTable(audits, AUDIT_COLUMNS)}`
          : "No site audits in this project yet. Start one with run_site_audit.",
        meta: buildProjectMeta(
          context,
          args.projectId,
          `/p/${args.projectId}/audit`,
        ),
        structuredContent: { audits },
      });
    },
  ),
};

// ─── delete_site_audit ──────────────────────────────────────────────────────

const deleteInputSchema = {
  projectId: projectIdSchema,
  auditId: z
    .string()
    .min(1)
    .describe(
      "Exact audit ID from list_site_audits or run_site_audit. Required; never defaults to the latest audit.",
    ),
} as const;

export const deleteSiteAuditTool = {
  name: "delete_site_audit",
  config: {
    title: "Delete site audit",
    description:
      "Permanently deletes one site audit of this project with its crawled pages, issues, and Lighthouse results. A running audit is stopped first. Same checks as deleting from the dashboard: the caller's workspace role must allow it, and an audit of another project is refused. Uses no credits. Ask the user to confirm before calling.",
    inputSchema: deleteInputSchema,
    outputSchema: {
      auditId: z.string(),
      deleted: z.literal(true),
      ...optionalMetaOutputSchema,
    },
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
      destructiveHint: true,
    },
  },
  handler: withMcpProjectAuth(
    async (args: z.infer<z.ZodObject<typeof deleteInputSchema>>, context) => {
      // AuditService.remove carries the role gate and the project scoping
      // (NOT_FOUND for an audit outside this project), exactly as the
      // dashboard's deleteAudit server function relies on.
      await AuditService.remove({
        auditId: args.auditId,
        projectId: args.projectId,
        actorUserId: context.auth.userId,
        organizationId: context.auth.organizationId,
        authMode: await getServerAuthMode(),
      });
      return mcpResponse({
        text: `Deleted site audit ${args.auditId}.`,
        meta: buildProjectMeta(
          context,
          args.projectId,
          `/p/${args.projectId}/audit`,
        ),
        structuredContent: { auditId: args.auditId, deleted: true as const },
      });
    },
  ),
};
