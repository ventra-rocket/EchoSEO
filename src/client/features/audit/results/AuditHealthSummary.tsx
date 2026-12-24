import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { sort } from "remeda";
import { Section } from "@/client/components/Page";
import { ScoreRing } from "@/client/components/ScoreRing";
import { notMaterializedMessages } from "@/client/features/audit/issues/AllIssuesTab";
import { compareSeverity } from "@/client/features/audit/issues/issue-filters";
import {
  IssueDetailDrawer,
  type SelectedRule,
} from "@/client/features/audit/issues/IssueDetailDrawer";
import {
  IssueRuleRow,
  type Rollup,
} from "@/client/features/audit/issues/IssueGroupList";
import {
  severityLabel,
  severityTone,
} from "@/client/features/audit/issues/SeverityBadge";
import { useIssueSummary } from "@/client/features/audit/issues/useIssueSummary";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Skeleton, SkeletonList } from "@/client/ui/skeleton";
import { Spinner } from "@/client/ui/spinner";
import { getSiteCards } from "@/serverFunctions/audit";

const FIRST_FIXES = 3;

/**
 * The top of the report: how healthy the site is and what to fix first.
 *
 * The score is the one the Projects page shows, the share of crawled pages with
 * no critical or high issue. The server keeps it for a site's latest crawl only,
 * so an older report leads with its issue count instead.
 */
export function AuditHealthSummary({
  projectId,
  auditId,
  showPending,
  onShowIssues,
}: {
  projectId: string;
  auditId: string;
  /** Whether to say that the issue analysis has not finished. */
  showPending: boolean;
  onShowIssues: () => void;
}) {
  const intl = useIntl();
  const [selectedRule, setSelectedRule] = useState<SelectedRule | null>(null);
  const summaryQuery = useIssueSummary(projectId, auditId);
  const isMaterialized = summaryQuery.data?.materializedAt != null;
  const cardsQuery = useQuery({
    queryKey: ["siteCards"],
    queryFn: () => getSiteCards(),
    enabled: isMaterialized,
    // A list cached before this crawl finished would still carry the last score.
    staleTime: 0,
  });
  const health =
    cardsQuery.data?.find((card) => card.crawl?.auditId === auditId)?.health ??
    null;

  if (summaryQuery.isLoading || (isMaterialized && cardsQuery.isLoading)) {
    return <HealthSkeleton />;
  }
  // The issues tab reports the failure and offers the retry.
  if (!summaryQuery.data) return null;
  if (!isMaterialized) {
    if (!showPending) return null;
    const waiting = summaryQuery.isFetching;
    const ids = notMaterializedMessages(waiting);
    return (
      <Alert
        tone={waiting ? "neutral" : "warning"}
        icon={waiting ? <Spinner label="" /> : undefined}
        title={intl.formatMessage({ id: ids.title })}
      >
        {intl.formatMessage({ id: ids.body })}
      </Alert>
    );
  }

  const rollups = sort(
    summaryQuery.data.rollups,
    (a, b) =>
      compareSeverity(a.severity, b.severity) || b.urlCount - a.urlCount,
  );

  return (
    <HealthFrame
      score={
        <>
          {health ? (
            <ScoreRing
              size={112}
              value={health.score}
              label={intl.formatMessage(
                { id: "audit.results.health.scoreLabel" },
                { score: health.score },
              )}
            >
              <span className="text-[2rem] font-semibold tracking-tight">
                {intl.formatNumber(health.score)}
              </span>
            </ScoreRing>
          ) : null}
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">
              {health ? (
                <FormattedMessage id="audit.results.health.title" />
              ) : (
                <FormattedMessage
                  id="audit.results.health.issuesFound"
                  values={{ count: rollups.length }}
                />
              )}
            </h2>
            {health ? (
              <p className="mt-1 text-[13px] text-pretty text-muted-foreground">
                <FormattedMessage
                  id="audit.results.health.scoreBody"
                  values={{
                    clean: health.pagesClean,
                    crawled: health.pagesCrawled,
                  }}
                />
              </p>
            ) : null}
            <SeverityCounts rollups={rollups} />
          </div>
        </>
      }
    >
      {rollups.length === 0 ? (
        <Empty
          size="sm"
          icon={<CheckCircle2 />}
          title={intl.formatMessage({ id: "audit.issues.none.title" })}
          description={intl.formatMessage({ id: "audit.issues.none.body" })}
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <h3 className="text-[15px] font-semibold tracking-tight">
              <FormattedMessage id="audit.results.health.fixFirst" />
            </h3>
            <Button
              variant="quiet"
              size="sm"
              iconRight={<ArrowRight />}
              onClick={onShowIssues}
            >
              <FormattedMessage
                id="audit.results.health.seeAll"
                values={{ count: rollups.length }}
              />
            </Button>
          </div>
          <ul className="divide-y divide-border">
            {rollups.slice(0, FIRST_FIXES).map((rule) => (
              <li key={rule.ruleId}>
                <IssueRuleRow
                  rule={rule}
                  showSeverity
                  onSelect={setSelectedRule}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {selectedRule ? (
        <IssueDetailDrawer
          key={selectedRule.ruleId}
          auditId={auditId}
          projectId={projectId}
          rule={selectedRule}
          onClose={() => setSelectedRule(null)}
        />
      ) : null}
    </HealthFrame>
  );
}

function SeverityCounts({ rollups }: { rollups: Rollup[] }) {
  const intl = useIntl();
  const counts = new Map<string, number>();
  for (const { severity } of rollups) {
    counts.set(severity, (counts.get(severity) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5">
      {[...counts].map(([severity, count]) => (
        <li key={severity}>
          <Badge tone={severityTone(severity)} dot>
            {severityLabel(intl, severity)} {intl.formatNumber(count)}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

function HealthFrame({
  score,
  children,
}: {
  score: ReactNode;
  children: ReactNode;
}) {
  return (
    <Section flush>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="flex items-center gap-5 border-b border-border p-5 lg:border-r lg:border-b-0">
          {score}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </Section>
  );
}

export function HealthSkeleton() {
  return (
    <HealthFrame
      score={
        <>
          <Skeleton className="size-28 flex-none rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-5 w-40" />
          </div>
        </>
      }
    >
      <div className="p-5">
        <SkeletonList rows={3} />
      </div>
    </HealthFrame>
  );
}
