import { AuditRepository } from "@/server/features/audit/repositories/AuditRepository";
import {
  getAuditPageAggregates,
  listAuditResultPages,
  listLighthouseWithPageUrl,
} from "@/server/features/audit/repositories/audit-results-queries";
import { AppError } from "@/server/lib/errors";
import { parseAuditConfig } from "@/server/lib/audit/types";
import type { AuditPagesQuery } from "@/types/schemas/audit";

/**
 * Everything the results page shows outside the paged pages table. Aggregates
 * only: a 5,000-page crawl no longer ships every row to the browser.
 */
async function getResults(auditId: string, projectId: string) {
  const audit = await AuditRepository.getAuditForProject(auditId, projectId);
  if (!audit) throw new AppError("NOT_FOUND");

  const config = parseAuditConfig(audit.config);
  if (!config) {
    throw new AppError("INTERNAL_ERROR", "Invalid audit configuration");
  }

  const [aggregates, lighthouse] = await Promise.all([
    getAuditPageAggregates(auditId),
    listLighthouseWithPageUrl(auditId),
  ]);

  return {
    audit: {
      id: audit.id,
      startUrl: audit.startUrl,
      status: audit.status,
      pagesCrawled: audit.pagesCrawled,
      pagesTotal: audit.pagesTotal,
      startedAt: audit.startedAt,
      completedAt: audit.completedAt,
      config,
      // Present only on a re-crawl launched to verify fixes; drives the
      // verification banner and lets a re-crawl name its own baseline.
      baselineAuditId: audit.baselineAuditId,
    },
    ...aggregates,
    lighthouse,
  };
}

/** One page of the pages table, after the audit is proven to be the project's. */
async function getResultPages(
  auditId: string,
  projectId: string,
  query: AuditPagesQuery,
) {
  const audit = await AuditRepository.getAuditForProject(auditId, projectId);
  if (!audit) throw new AppError("NOT_FOUND");
  return listAuditResultPages(auditId, query);
}

export const AuditResultsService = { getResults, getResultPages } as const;
