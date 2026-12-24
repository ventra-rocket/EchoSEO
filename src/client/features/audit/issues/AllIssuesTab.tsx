import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import {
  getAuditIssueComparison,
  getComparableSnapshots,
} from "@/serverFunctions/audit-issues";
import { useLocale } from "@/client/i18n/I18nProvider";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import {
  compareSeverity,
  type IssueFilters,
} from "@/client/features/audit/issues/issue-filters";
import { IssueGroupList } from "@/client/features/audit/issues/IssueGroupList";
import {
  IssueDetailDrawer,
  type SelectedRule,
} from "@/client/features/audit/issues/IssueDetailDrawer";
import { useIssueSummary } from "@/client/features/audit/issues/useIssueSummary";
import { ComparisonBar } from "@/client/features/audit/history/ComparisonBar";
import { BaselineSelector } from "@/client/features/audit/history/BaselineSelector";
import { Empty } from "@/client/ui/empty";
import { SkeletonList } from "@/client/ui/skeleton";
import { Spinner } from "@/client/ui/spinner";
import { sort } from "remeda";

/**
 * All Issues: every rule the audit found a problem for, most severe first, with
 * the affected URLs one click away, and, once a second crawl exists, what
 * changed since a chosen baseline.
 *
 * Three summary states are deliberately distinct. `materializedAt === null`
 * means issue analysis never ran (or died) for this crawl, which must never be
 * drawn as a clean result: the whole reason the timestamp is persisted. An
 * empty rollup list with a timestamp is a genuinely clean crawl. Anything else
 * is the grouped list. The comparison bar layers a further distinction on top:
 * first-crawl vs not-yet-comparable vs a real delta.
 */
export function AllIssuesTab({
  auditId,
  projectId,
  filters,
  onFiltersChange,
}: {
  auditId: string;
  projectId: string;
  filters: IssueFilters;
  onFiltersChange: (filters: Partial<IssueFilters>) => void;
}) {
  const intl = useIntl();
  const { locale } = useLocale();
  const [selectedRule, setSelectedRule] = useState<SelectedRule | null>(null);
  // undefined = let the server auto-pick the most recent comparable prior crawl.
  const [baselineAuditId, setBaselineAuditId] = useState<string | undefined>(
    undefined,
  );

  const summaryQuery = useIssueSummary(projectId, auditId);
  const isMaterialized = summaryQuery.data?.materializedAt != null;

  // Both comparison reads wait for materialization: before it, there is nothing
  // to diff and the summary is still polling. They degrade independently of the
  // issue list: a failed comparison just hides the bar, never the issues.
  const comparisonQuery = useQuery({
    queryKey: [
      "audit-issue-comparison",
      projectId,
      auditId,
      baselineAuditId ?? "auto",
      locale,
    ],
    queryFn: () =>
      getAuditIssueComparison({
        data: { projectId, auditId, baselineAuditId, locale },
      }),
    enabled: isMaterialized,
  });

  const snapshotsQuery = useQuery({
    queryKey: ["audit-comparable-snapshots", projectId, auditId],
    queryFn: () => getComparableSnapshots({ data: { projectId, auditId } }),
    enabled: isMaterialized,
  });

  if (summaryQuery.isLoading) {
    return (
      <div className="p-5">
        <SkeletonList rows={5} />
      </div>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <div className="p-5">
        <QueryErrorAlert
          message={intl.formatMessage({ id: "audit.issues.loadError" })}
          onRetry={() => void summaryQuery.refetch()}
          isRetrying={summaryQuery.isFetching}
        />
      </div>
    );
  }

  const { materializedAt, rollups } = summaryQuery.data;

  if (materializedAt === null) {
    const ids = notMaterializedMessages(summaryQuery.isFetching);
    return (
      <Empty
        role="status"
        icon={
          summaryQuery.isFetching ? <Spinner label="" /> : <TriangleAlert />
        }
        title={intl.formatMessage({ id: ids.title })}
        description={intl.formatMessage({ id: ids.body })}
      />
    );
  }

  const comparison = comparisonQuery.data;

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-border px-5 py-3 md:flex-row md:items-center md:justify-between">
        <ComparisonBar
          comparison={comparison}
          isLoading={comparisonQuery.isFetching}
          isError={comparisonQuery.isError}
        />
        {/* Renders nothing until a valid earlier crawl exists. */}
        <BaselineSelector
          snapshots={snapshotsQuery.data ?? []}
          value={baselineAuditId}
          onChange={setBaselineAuditId}
        />
      </div>

      {rollups.length === 0 ? (
        <Empty
          icon={<CheckCircle2 />}
          title={intl.formatMessage({ id: "audit.issues.none.title" })}
          description={intl.formatMessage({ id: "audit.issues.none.body" })}
        />
      ) : (
        <IssueGroupList
          rollups={sort(
            rollups,
            (a, b) =>
              compareSeverity(a.severity, b.severity) ||
              b.urlCount - a.urlCount,
          )}
          deltaByRule={
            comparison?.state === "comparable" ? comparison.byRule : undefined
          }
          filters={filters}
          onFiltersChange={onFiltersChange}
          onSelectRule={setSelectedRule}
        />
      )}

      <p className="border-t border-border px-5 py-3 text-xs text-pretty text-muted-foreground">
        <FormattedMessage id="audit.issues.uncoveredNote" />
      </p>

      {selectedRule && (
        <IssueDetailDrawer
          // Keyed by rule so opening a different issue remounts the drawer.
          // Without it the drawer keeps the previous rule's page number and
          // opens on page 3 of a list that may only have one page.
          key={selectedRule.ruleId}
          auditId={auditId}
          projectId={projectId}
          rule={selectedRule}
          onClose={() => setSelectedRule(null)}
        />
      )}
    </div>
  );
}

/**
 * Issue analysis runs after the crawl seals and is allowed to fail without
 * failing the audit, so an unanswered snapshot means either "still working" or
 * "gave up". Both report the same fact (we do not know yet) and neither is a
 * clean result. Only once polling has stopped is it fair to suggest a re-run.
 */
export function notMaterializedMessages(stillWaiting: boolean) {
  return stillWaiting
    ? ({
        title: "audit.issues.notMaterialized.waitingTitle",
        body: "audit.issues.notMaterialized.waitingBody",
      } as const)
    : ({
        title: "audit.issues.notMaterialized.failedTitle",
        body: "audit.issues.notMaterialized.failedBody",
      } as const);
}
