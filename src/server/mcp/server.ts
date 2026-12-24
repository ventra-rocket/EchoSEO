import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { instrumentMcpToolHandler } from "@/server/mcp/instrumentation";
import { archiveProjectTool } from "@/server/mcp/tools/archive-project";
import { getBacklinksOverviewTool } from "@/server/mcp/tools/get-backlinks-overview";
import { getBacklinksProfileTool } from "@/server/mcp/tools/get-backlinks-profile";
import { getDomainKeywordSuggestionsTool } from "@/server/mcp/tools/get-domain-keyword-suggestions";
import { getDomainOverviewTool } from "@/server/mcp/tools/get-domain-overview";
import { getRankTrackerTool } from "@/server/mcp/tools/get-rank-tracker";
import { getRankHistoryTool } from "@/server/mcp/tools/get-rank-history";
import { getAiVisibilityTool } from "@/server/mcp/tools/get-ai-visibility";
import { getLocalRankGridTool } from "@/server/mcp/tools/get-local-rank-grid";
import { getSerpResultsTool } from "@/server/mcp/tools/get-serp-results";
import { listProjectsTool } from "@/server/mcp/tools/list-projects";
import { listSavedKeywordsTool } from "@/server/mcp/tools/list-saved-keywords";
import {
  findSerpCompetitorsTool,
  getGoogleBusinessQuestionsTool,
  getKeywordMetricsTool,
  getLocalSerpResultsTool,
  getRankedKeywordsTool,
  searchLocalBusinessesTool,
} from "@/server/mcp/tools/dataforseo-research-tools";
import { researchKeywordsTool } from "@/server/mcp/tools/research-keywords";
import { removeSavedKeywordsTool } from "@/server/mcp/tools/remove-saved-keywords";
import { saveKeywordsTool } from "@/server/mcp/tools/save-keywords";
import {
  getSearchConsolePerformanceTool,
  inspectUrlsTool,
} from "@/server/mcp/tools/search-console-tools";
import {
  getAuditIssuesTool,
  getAuditPagesTool,
  getAuditStatusTool,
  runSiteAuditTool,
} from "@/server/mcp/tools/site-audit-tools";
import {
  deleteSiteAuditTool,
  listSiteAuditsTool,
} from "@/server/mcp/tools/site-audit-cleanup-tools";
import { getLinkingDomainsTool } from "@/server/mcp/tools/get-linking-domains";
import {
  getPageBriefTool,
  getSearchDropsTool,
  getSearchTasksTool,
} from "@/server/mcp/tools/search-improvement-tools";
import { suggestKeywordsTool } from "@/server/mcp/tools/suggest-keywords";
import { whoamiTool } from "@/server/mcp/tools/whoami";

// Each handler is wrapped with instrumentMcpToolHandler so failures reach
// PostHog — the MCP route has no error middleware of its own. Tools are
// registered one explicit call at a time (not via a loop/helper) so each one's
// input/output schema types stay concrete, which the SDK's registerTool
// generics require to type the handler callback.
export function registerOpenSeoMcpTools(server: McpServer) {
  server.registerTool(
    whoamiTool.name,
    whoamiTool.config,
    instrumentMcpToolHandler(
      whoamiTool.name,
      whoamiTool.config.outputSchema,
      whoamiTool.handler,
    ),
  );
  server.registerTool(
    listProjectsTool.name,
    listProjectsTool.config,
    instrumentMcpToolHandler(
      listProjectsTool.name,
      listProjectsTool.config.outputSchema,
      listProjectsTool.handler,
    ),
  );
  // Destructive (annotated destructiveHint) but reversible from the dashboard;
  // same organization scoping and "only project" guard as the dashboard.
  server.registerTool(
    archiveProjectTool.name,
    archiveProjectTool.config,
    instrumentMcpToolHandler(
      archiveProjectTool.name,
      archiveProjectTool.config.outputSchema,
      archiveProjectTool.handler,
    ),
  );
  server.registerTool(
    listSavedKeywordsTool.name,
    listSavedKeywordsTool.config,
    instrumentMcpToolHandler(
      listSavedKeywordsTool.name,
      listSavedKeywordsTool.config.outputSchema,
      listSavedKeywordsTool.handler,
    ),
  );
  server.registerTool(
    suggestKeywordsTool.name,
    suggestKeywordsTool.config,
    instrumentMcpToolHandler(
      suggestKeywordsTool.name,
      suggestKeywordsTool.config.outputSchema,
      suggestKeywordsTool.handler,
    ),
  );
  server.registerTool(
    getLinkingDomainsTool.name,
    getLinkingDomainsTool.config,
    instrumentMcpToolHandler(
      getLinkingDomainsTool.name,
      getLinkingDomainsTool.config.outputSchema,
      getLinkingDomainsTool.handler,
    ),
  );
  server.registerTool(
    researchKeywordsTool.name,
    researchKeywordsTool.config,
    instrumentMcpToolHandler(
      researchKeywordsTool.name,
      researchKeywordsTool.config.outputSchema,
      researchKeywordsTool.handler,
    ),
  );
  server.registerTool(
    saveKeywordsTool.name,
    saveKeywordsTool.config,
    instrumentMcpToolHandler(
      saveKeywordsTool.name,
      saveKeywordsTool.config.outputSchema,
      saveKeywordsTool.handler,
    ),
  );
  server.registerTool(
    removeSavedKeywordsTool.name,
    removeSavedKeywordsTool.config,
    instrumentMcpToolHandler(
      removeSavedKeywordsTool.name,
      removeSavedKeywordsTool.config.outputSchema,
      removeSavedKeywordsTool.handler,
    ),
  );
  server.registerTool(
    getDomainOverviewTool.name,
    getDomainOverviewTool.config,
    instrumentMcpToolHandler(
      getDomainOverviewTool.name,
      getDomainOverviewTool.config.outputSchema,
      getDomainOverviewTool.handler,
    ),
  );
  server.registerTool(
    getDomainKeywordSuggestionsTool.name,
    getDomainKeywordSuggestionsTool.config,
    instrumentMcpToolHandler(
      getDomainKeywordSuggestionsTool.name,
      getDomainKeywordSuggestionsTool.config.outputSchema,
      getDomainKeywordSuggestionsTool.handler,
    ),
  );
  server.registerTool(
    getBacklinksOverviewTool.name,
    getBacklinksOverviewTool.config,
    instrumentMcpToolHandler(
      getBacklinksOverviewTool.name,
      getBacklinksOverviewTool.config.outputSchema,
      getBacklinksOverviewTool.handler,
    ),
  );
  server.registerTool(
    getBacklinksProfileTool.name,
    getBacklinksProfileTool.config,
    instrumentMcpToolHandler(
      getBacklinksProfileTool.name,
      getBacklinksProfileTool.config.outputSchema,
      getBacklinksProfileTool.handler,
    ),
  );
  server.registerTool(
    getSerpResultsTool.name,
    getSerpResultsTool.config,
    instrumentMcpToolHandler(
      getSerpResultsTool.name,
      getSerpResultsTool.config.outputSchema,
      getSerpResultsTool.handler,
    ),
  );
  server.registerTool(
    getRankTrackerTool.name,
    getRankTrackerTool.config,
    instrumentMcpToolHandler(
      getRankTrackerTool.name,
      getRankTrackerTool.config.outputSchema,
      getRankTrackerTool.handler,
    ),
  );
  server.registerTool(
    getRankHistoryTool.name,
    getRankHistoryTool.config,
    instrumentMcpToolHandler(
      getRankHistoryTool.name,
      getRankHistoryTool.config.outputSchema,
      getRankHistoryTool.handler,
    ),
  );
  server.registerTool(
    getAiVisibilityTool.name,
    getAiVisibilityTool.config,
    instrumentMcpToolHandler(
      getAiVisibilityTool.name,
      getAiVisibilityTool.config.outputSchema,
      getAiVisibilityTool.handler,
    ),
  );
  server.registerTool(
    getLocalRankGridTool.name,
    getLocalRankGridTool.config,
    instrumentMcpToolHandler(
      getLocalRankGridTool.name,
      getLocalRankGridTool.config.outputSchema,
      getLocalRankGridTool.handler,
    ),
  );
  server.registerTool(
    getRankedKeywordsTool.name,
    getRankedKeywordsTool.config,
    instrumentMcpToolHandler(
      getRankedKeywordsTool.name,
      getRankedKeywordsTool.config.outputSchema,
      getRankedKeywordsTool.handler,
    ),
  );
  server.registerTool(
    findSerpCompetitorsTool.name,
    findSerpCompetitorsTool.config,
    instrumentMcpToolHandler(
      findSerpCompetitorsTool.name,
      findSerpCompetitorsTool.config.outputSchema,
      findSerpCompetitorsTool.handler,
    ),
  );
  server.registerTool(
    searchLocalBusinessesTool.name,
    searchLocalBusinessesTool.config,
    instrumentMcpToolHandler(
      searchLocalBusinessesTool.name,
      searchLocalBusinessesTool.config.outputSchema,
      searchLocalBusinessesTool.handler,
    ),
  );
  server.registerTool(
    getLocalSerpResultsTool.name,
    getLocalSerpResultsTool.config,
    instrumentMcpToolHandler(
      getLocalSerpResultsTool.name,
      getLocalSerpResultsTool.config.outputSchema,
      getLocalSerpResultsTool.handler,
    ),
  );
  server.registerTool(
    getGoogleBusinessQuestionsTool.name,
    getGoogleBusinessQuestionsTool.config,
    instrumentMcpToolHandler(
      getGoogleBusinessQuestionsTool.name,
      getGoogleBusinessQuestionsTool.config.outputSchema,
      getGoogleBusinessQuestionsTool.handler,
    ),
  );
  server.registerTool(
    getKeywordMetricsTool.name,
    getKeywordMetricsTool.config,
    instrumentMcpToolHandler(
      getKeywordMetricsTool.name,
      getKeywordMetricsTool.config.outputSchema,
      getKeywordMetricsTool.handler,
    ),
  );
  server.registerTool(
    getSearchConsolePerformanceTool.name,
    getSearchConsolePerformanceTool.config,
    instrumentMcpToolHandler(
      getSearchConsolePerformanceTool.name,
      getSearchConsolePerformanceTool.config.outputSchema,
      getSearchConsolePerformanceTool.handler,
    ),
  );
  server.registerTool(
    inspectUrlsTool.name,
    inspectUrlsTool.config,
    instrumentMcpToolHandler(
      inspectUrlsTool.name,
      inspectUrlsTool.config.outputSchema,
      inspectUrlsTool.handler,
    ),
  );
  // Site Audit. `run_site_audit` is the only registration here that is not a
  // read: it starts a crawl against a third-party site, and carries the same
  // managed-access, role, verification, capacity and throttle gates as the
  // dashboard launch it mirrors.
  server.registerTool(
    runSiteAuditTool.name,
    runSiteAuditTool.config,
    instrumentMcpToolHandler(
      runSiteAuditTool.name,
      runSiteAuditTool.config.outputSchema,
      runSiteAuditTool.handler,
    ),
  );
  server.registerTool(
    getAuditStatusTool.name,
    getAuditStatusTool.config,
    instrumentMcpToolHandler(
      getAuditStatusTool.name,
      getAuditStatusTool.config.outputSchema,
      getAuditStatusTool.handler,
    ),
  );
  server.registerTool(
    getAuditIssuesTool.name,
    getAuditIssuesTool.config,
    instrumentMcpToolHandler(
      getAuditIssuesTool.name,
      getAuditIssuesTool.config.outputSchema,
      getAuditIssuesTool.handler,
    ),
  );
  server.registerTool(
    getAuditPagesTool.name,
    getAuditPagesTool.config,
    instrumentMcpToolHandler(
      getAuditPagesTool.name,
      getAuditPagesTool.config.outputSchema,
      getAuditPagesTool.handler,
    ),
  );
  // Site audit cleanup. `delete_site_audit` is destructive and goes through
  // AuditService.remove, the same role gate and project scoping as the
  // dashboard's delete.
  server.registerTool(
    listSiteAuditsTool.name,
    listSiteAuditsTool.config,
    instrumentMcpToolHandler(
      listSiteAuditsTool.name,
      listSiteAuditsTool.config.outputSchema,
      listSiteAuditsTool.handler,
    ),
  );
  server.registerTool(
    deleteSiteAuditTool.name,
    deleteSiteAuditTool.config,
    instrumentMcpToolHandler(
      deleteSiteAuditTool.name,
      deleteSiteAuditTool.config.outputSchema,
      deleteSiteAuditTool.handler,
    ),
  );
  server.registerTool(
    getSearchDropsTool.name,
    getSearchDropsTool.config,
    instrumentMcpToolHandler(
      getSearchDropsTool.name,
      getSearchDropsTool.config.outputSchema,
      getSearchDropsTool.handler,
    ),
  );
  server.registerTool(
    getPageBriefTool.name,
    getPageBriefTool.config,
    instrumentMcpToolHandler(
      getPageBriefTool.name,
      getPageBriefTool.config.outputSchema,
      getPageBriefTool.handler,
    ),
  );
  server.registerTool(
    getSearchTasksTool.name,
    getSearchTasksTool.config,
    instrumentMcpToolHandler(
      getSearchTasksTool.name,
      getSearchTasksTool.config.outputSchema,
      getSearchTasksTool.handler,
    ),
  );
}
