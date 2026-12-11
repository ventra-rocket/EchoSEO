import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolExtra } from "@/server/mcp/context";
import { MCP_AUTH_CONTEXT_PROP } from "@/server/mcp/context";
import { AppError } from "@/server/lib/errors";
import { archiveProjectTool } from "./archive-project";
import { removeSavedKeywordsTool } from "./remove-saved-keywords";
import {
  deleteSiteAuditTool,
  listSiteAuditsTool,
} from "./site-audit-cleanup-tools";

const mocks = vi.hoisted(() => ({
  getAccessibleProject: vi.fn(),
  archiveProject: vi.fn(),
  removeSavedKeywords: vi.fn(),
  getHistory: vi.fn(),
  removeAudit: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: () => Promise.resolve(false),
  getServerAuthMode: () => Promise.resolve("local_noauth"),
}));
vi.mock("@/server/features/projects/services/ProjectService", () => ({
  ProjectService: {
    getAccessibleProject: mocks.getAccessibleProject,
    archiveProject: mocks.archiveProject,
  },
}));
vi.mock("@/server/features/keywords/services/KeywordResearchService", () => ({
  KeywordResearchService: { removeSavedKeywords: mocks.removeSavedKeywords },
}));
vi.mock("@/server/features/audit/services/AuditService", () => ({
  AuditService: { getHistory: mocks.getHistory, remove: mocks.removeAudit },
}));

const toolExtra: ToolExtra = {
  signal: new AbortController().signal,
  requestId: 1,
  sendNotification: vi.fn(),
  sendRequest: vi.fn(),
  authInfo: {
    token: "token",
    clientId: "client_123",
    scopes: ["mcp"],
    resource: new URL("https://open-seo.test/mcp"),
    extra: {
      [MCP_AUTH_CONTEXT_PROP]: {
        userId: "user_123",
        userEmail: "alice@example.com",
        organizationId: "org_123",
        clientId: "client_123",
        scopes: ["mcp"],
        audience: "https://open-seo.test/mcp",
        subject: "user_123",
        baseUrl: "https://open-seo.test",
      },
    },
  } satisfies AuthInfo,
};

function text(result: { content?: Array<{ type: string }> }): string {
  const [first] = result.content ?? [];
  return first && "text" in first && typeof first.text === "string"
    ? first.text
    : "";
}

describe("MCP cleanup tools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Only project_1 is accessible to the token's organization.
    mocks.getAccessibleProject.mockImplementation(
      async (access: { organizationId: string }, projectId: string) =>
        access.organizationId === "org_123" && projectId === "project_1"
          ? { id: "project_1" }
          : null,
    );
  });

  it("annotates every deleting tool as destructive and keeps list read-only", () => {
    for (const tool of [
      removeSavedKeywordsTool,
      archiveProjectTool,
      deleteSiteAuditTool,
    ]) {
      expect(tool.config.annotations).toMatchObject({
        readOnlyHint: false,
        destructiveHint: true,
      });
    }
    expect(listSiteAuditsTool.config.annotations.readOnlyHint).toBe(true);
  });

  describe.each([
    [
      "remove_saved_keywords",
      () =>
        removeSavedKeywordsTool.handler(
          { projectId: "project_other", savedKeywordIds: ["saved_1"] },
          toolExtra,
        ),
      mocks.removeSavedKeywords,
    ],
    [
      "archive_project",
      () =>
        archiveProjectTool.handler({ projectId: "project_other" }, toolExtra),
      mocks.archiveProject,
    ],
    [
      "list_site_audits",
      () =>
        listSiteAuditsTool.handler({ projectId: "project_other" }, toolExtra),
      mocks.getHistory,
    ],
    [
      "delete_site_audit",
      () =>
        deleteSiteAuditTool.handler(
          { projectId: "project_other", auditId: "audit_1" },
          toolExtra,
        ),
      mocks.removeAudit,
    ],
  ])("%s", (_name, call, service) => {
    it("refuses a project outside the token's organization before touching data", async () => {
      await expect(call()).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(service).not.toHaveBeenCalled();
    });
  });

  it("remove_saved_keywords deletes only within the authorized project and reports the real count", async () => {
    mocks.removeSavedKeywords.mockResolvedValue({
      success: true,
      deletedCount: 1,
    });

    const result = await removeSavedKeywordsTool.handler(
      { projectId: "project_1", savedKeywordIds: ["saved_1", "saved_foreign"] },
      toolExtra,
    );

    expect(mocks.removeSavedKeywords).toHaveBeenCalledWith("project_1", {
      projectId: "project_1",
      savedKeywordIds: ["saved_1", "saved_foreign"],
    });
    expect(result.structuredContent).toMatchObject({
      projectId: "project_1",
      requested: 2,
      deletedCount: 1,
    });
    expect(text(result)).toBe(
      "Deleted 1 of 2 requested saved keywords from project project_1.",
    );
  });

  it("archive_project archives within the token's organization and links the restore page", async () => {
    mocks.archiveProject.mockResolvedValue({ success: true });

    const result = await archiveProjectTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(mocks.archiveProject).toHaveBeenCalledWith(
      { organizationId: "org_123", userId: "user_123" },
      { projectId: "project_1" },
    );
    expect(result.structuredContent).toMatchObject({
      projectId: "project_1",
      archived: true,
    });
    expect(text(result)).toContain("https://open-seo.test/projects");
  });

  it("archive_project surfaces the service's only-project refusal", async () => {
    mocks.archiveProject.mockRejectedValue(
      new AppError("CONFLICT", "You can't archive your only project."),
    );

    await expect(
      archiveProjectTool.handler({ projectId: "project_1" }, toolExtra),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("list_site_audits renders the project's audits", async () => {
    const audits = [
      {
        id: "audit_2",
        startUrl: "https://example.com/",
        status: "completed",
        pagesCrawled: 42,
        pagesTotal: 42,
        ranLighthouse: false,
        startedAt: "2026-12-01T00:00:00.000Z",
        completedAt: "2026-12-01T00:10:00.000Z",
      },
    ];
    mocks.getHistory.mockResolvedValue(audits);

    const result = await listSiteAuditsTool.handler(
      { projectId: "project_1" },
      toolExtra,
    );

    expect(mocks.getHistory).toHaveBeenCalledWith("project_1");
    expect(result.structuredContent).toMatchObject({ audits });
    expect(text(result)).toContain(
      "audit_2 | https://example.com/ | completed | 42",
    );
  });

  it("delete_site_audit passes the caller's identity to the service's role gate and project scoping", async () => {
    mocks.removeAudit.mockResolvedValue(undefined);

    const result = await deleteSiteAuditTool.handler(
      { projectId: "project_1", auditId: "audit_1" },
      toolExtra,
    );

    expect(mocks.removeAudit).toHaveBeenCalledWith({
      auditId: "audit_1",
      projectId: "project_1",
      actorUserId: "user_123",
      organizationId: "org_123",
      authMode: "local_noauth",
    });
    expect(result.structuredContent).toMatchObject({
      auditId: "audit_1",
      deleted: true,
    });
  });

  it("delete_site_audit surfaces an audit of another project as not found", async () => {
    mocks.removeAudit.mockRejectedValue(new AppError("NOT_FOUND"));

    await expect(
      deleteSiteAuditTool.handler(
        { projectId: "project_1", auditId: "audit_of_project_2" },
        toolExtra,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
