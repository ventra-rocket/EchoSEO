import type { getAuditPages, getAuditResults } from "@/serverFunctions/audit";

export type AuditResultsData = Awaited<ReturnType<typeof getAuditResults>>;
export type AuditPagesPage = Awaited<ReturnType<typeof getAuditPages>>;
