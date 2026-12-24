import { useQuery } from "@tanstack/react-query";
import { useLocale } from "@/client/i18n/I18nProvider";
import { getAuditIssueSummary } from "@/serverFunctions/audit-issues";

/**
 * How many times to re-ask before accepting that materialization is not coming.
 * At 4s apart this waits about two minutes: comfortably longer than the step
 * takes, and bounded so a genuinely failed audit does not poll a tab forever.
 */
const MATERIALIZATION_POLL_LIMIT = 30;

/** The per-rule issue counts, shared by the overview and the issues tab. */
export function useIssueSummary(projectId: string, auditId: string) {
  const { locale } = useLocale();
  return useQuery({
    queryKey: ["audit-issue-summary", projectId, auditId, locale],
    queryFn: () =>
      getAuditIssueSummary({ data: { projectId, auditId, locale } }),
    // Issue materialization is a workflow step that runs AFTER the audit is
    // marked completed, so an unanswered snapshot is the ordinary state for the
    // first seconds, exactly when someone watching the crawl opens the report.
    // Poll until it resolves rather than leaving the app's 5-minute staleTime
    // to freeze a "didn't complete" message over a perfectly healthy audit.
    refetchInterval: (query) =>
      query.state.data?.materializedAt == null &&
      query.state.dataUpdateCount < MATERIALIZATION_POLL_LIMIT
        ? 4000
        : false,
    staleTime: 0,
  });
}
