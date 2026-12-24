import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FormattedMessage, useIntl } from "react-intl";
import { Page } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import {
  getAuditAccess,
  getAuditResults,
  getAuditStatus,
} from "@/serverFunctions/audit";
import { auditSearchSchema, type AuditTab } from "@/types/schemas/audit";
import type { IssueFilters } from "@/client/features/audit/issues/issue-filters";
import { LaunchView } from "@/client/features/audit/launch/LaunchView";
import { HealthSkeleton } from "@/client/features/audit/results/AuditHealthSummary";
import { ResultsView } from "@/client/features/audit/results/ResultsView";
import { RecrawlVerifyButton } from "@/client/features/audit/verification/RecrawlVerifyButton";
import { VerificationOutcomeBanner } from "@/client/features/audit/verification/VerificationOutcomeBanner";
import { IndexNowCard } from "@/client/features/audit/indexnow/IndexNowCard";
import { PeriodicReportCard } from "@/client/features/audit/reports/PeriodicReportCard";
import { GoogleIndexStatusCard } from "@/client/features/audit/indexing/GoogleIndexStatusCard";
import { CompetitorsCard } from "@/client/features/audit/competitors/CompetitorsCard";
import { ComparisonTable } from "@/client/features/audit/competitors/ComparisonTable";
import {
  extractHostname,
  parseAuditTimestamp,
  StatusBadge,
} from "@/client/features/audit/shared";
import { CrawlProgressCard } from "@/client/features/audit/progress/CrawlProgressCard";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Skeleton } from "@/client/ui/skeleton";

export const Route = createFileRoute<"/_project/p/$projectId/audit/">(
  "/_project/p/$projectId/audit/",
)({
  validateSearch: auditSearchSchema,
  component: SiteAuditPage,
});

function SiteAuditPage() {
  const { projectId } = Route.useParams();
  const search = Route.useSearch();
  const { auditId, tab } = search;
  const navigate = useNavigate({ from: Route.fullPath });

  // Widened from string-only: the All Issues tab pages server-side, so a
  // numeric page has to survive the round trip through the URL.
  const setSearchParams = useCallback(
    (updates: Record<string, string | number | undefined>) => {
      void navigate({
        search: (prev) => ({ ...prev, ...updates }),
        replace: true,
      });
    },
    [navigate],
  );

  const issueFilters: IssueFilters = {
    group: search.issueGroup,
    severity: search.issueSeverity,
  };

  if (!auditId) {
    return (
      <LaunchView
        projectId={projectId}
        onAuditStarted={(id) => setSearchParams({ auditId: id, tab: "issues" })}
      />
    );
  }

  return (
    <AuditDetail
      projectId={projectId}
      auditId={auditId}
      tab={tab}
      issueFilters={issueFilters}
      onIssueFiltersChange={(next) =>
        setSearchParams({
          issueGroup: next.group,
          issueSeverity: next.severity,
        })
      }
      onBack={() => setSearchParams({ auditId: undefined })}
      onTabChange={(nextTab) => setSearchParams({ tab: nextTab })}
      onOpenAudit={(id) => setSearchParams({ auditId: id, tab: "issues" })}
    />
  );
}

function AuditDetail({
  projectId,
  auditId,
  tab,
  issueFilters,
  onIssueFiltersChange,
  onBack,
  onTabChange,
  onOpenAudit,
}: {
  projectId: string;
  auditId: string;
  tab: string;
  issueFilters: IssueFilters;
  onIssueFiltersChange: (filters: Partial<IssueFilters>) => void;
  onBack: () => void;
  onTabChange: (tab: AuditTab) => void;
  onOpenAudit: (auditId: string) => void;
}) {
  const intl = useIntl();

  const statusQuery = useQuery({
    queryKey: ["audit-status", projectId, auditId],
    queryFn: () => getAuditStatus({ data: { projectId, auditId } }),
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.status === "running" ? 3000 : false;
    },
  });

  const isComplete = statusQuery.data?.status === "completed";
  const isFailed = statusQuery.data?.status === "failed";
  const isRunning = statusQuery.data?.status === "running";

  // This page polls; the audits table does not refetch on mount inside its
  // 5-minute staleTime. Without this, walking back from a finished audit showed
  // it as still running.
  const queryClient = useQueryClient();
  useEffect(() => {
    if (isRunning) return;
    void queryClient.invalidateQueries({
      queryKey: ["audit-history", projectId],
    });
  }, [isRunning, projectId, queryClient]);

  const resultsQuery = useQuery({
    queryKey: ["audit-results", projectId, auditId],
    queryFn: () => getAuditResults({ data: { projectId, auditId } }),
    enabled: isComplete,
  });

  const accessQuery = useQuery({
    queryKey: ["audit-access", projectId],
    queryFn: () => getAuditAccess({ data: { projectId } }),
  });

  const status = statusQuery.data;
  const back = (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3"
      icon={<ArrowLeft />}
      onClick={onBack}
    >
      <FormattedMessage id="audit.chrome.allAudits" />
    </Button>
  );

  if (!status) {
    return (
      <Page
        back={back}
        title={intl.formatMessage({ id: "audit.chrome.heading" })}
      >
        {statusQuery.isError ? (
          <QueryErrorAlert
            message={intl.formatMessage({ id: "audit.chrome.loadError" })}
            onRetry={() => void statusQuery.refetch()}
            isRetrying={statusQuery.isFetching}
          />
        ) : (
          <ResultsSkeleton />
        )}
      </Page>
    );
  }

  const results = resultsQuery.data;
  const hostname = extractHostname(status.startUrl);
  const canManage = accessQuery.data?.canManage ?? false;

  return (
    <Page
      back={back}
      title={hostname}
      badge={<StatusBadge status={status.status} />}
      description={intl.formatMessage(
        { id: "audit.chrome.startedAt" },
        {
          startedAt: intl.formatDate(parseAuditTimestamp(status.startedAt), {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }),
        },
      )}
      actions={
        results ? (
          <RecrawlVerifyButton
            projectId={projectId}
            baselineAuditId={results.audit.id}
            startUrl={results.audit.startUrl}
            config={results.audit.config}
            onStarted={onOpenAudit}
          />
        ) : isFailed ? (
          <Button size="lg" onClick={onBack}>
            <FormattedMessage id="audit.chrome.launch.title" />
          </Button>
        ) : null
      }
    >
      {isRunning && (
        <CrawlProgressCard
          projectId={projectId}
          auditId={auditId}
          status={status}
        />
      )}

      {isFailed && <FailedNotice errorMessage={status.errorMessage} />}

      {/* A thin crawl and a crashed crawl are different events with different
          fixes, and the old single banner asserted "anti-bot or firewall" for
          both, at a site whose only problem was our own 1 MiB step-output
          limit. */}
      {isComplete && status.pagesCrawled <= 1 && (
        <ThinCrawlNotice
          pagesCrawled={status.pagesCrawled}
          hostname={hostname}
        />
      )}

      {isComplete && resultsQuery.isPending && <ResultsSkeleton />}
      {isComplete && resultsQuery.isError && (
        <QueryErrorAlert
          message={intl.formatMessage({ id: "audit.chrome.resultsError" })}
          onRetry={() => void resultsQuery.refetch()}
          isRetrying={resultsQuery.isFetching}
        />
      )}

      {isComplete && results && (
        <>
          <ResultsView
            projectId={projectId}
            data={results}
            tab={tab}
            onTabChange={onTabChange}
            issueFilters={issueFilters}
            onIssueFiltersChange={onIssueFiltersChange}
            verification={
              results.audit.baselineAuditId ? (
                <VerificationOutcomeBanner
                  projectId={projectId}
                  auditId={auditId}
                />
              ) : null
            }
          />
          {canManage && (
            <CompetitorsCard projectId={projectId} auditId={auditId} />
          )}
          <ComparisonTable
            projectId={projectId}
            auditId={auditId}
            canManage={canManage}
          />
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="min-w-0 space-y-6">
              <GoogleIndexStatusCard
                projectId={projectId}
                auditId={auditId}
                canInspect={accessQuery.data?.canLaunch ?? false}
              />
              {canManage && (
                <IndexNowCard projectId={projectId} auditId={auditId} />
              )}
            </div>
            {canManage && (
              <PeriodicReportCard projectId={projectId} auditId={auditId} />
            )}
          </div>
        </>
      )}
    </Page>
  );
}

function SupportLink({ children }: { children: ReactNode }) {
  return (
    <Link className="text-primary underline underline-offset-2" to="/support">
      {children}
    </Link>
  );
}

function FailedNotice({ errorMessage }: { errorMessage: string | null }) {
  return (
    <Alert
      tone="danger"
      title={<FormattedMessage id="audit.chrome.failed.title" />}
    >
      <p>
        {errorMessage ? (
          <FormattedMessage
            id="audit.chrome.failed.reported"
            values={{
              errorMessage,
              mono: (chunks) => (
                <code className="text-xs break-all">{chunks}</code>
              ),
            }}
          />
        ) : (
          <FormattedMessage id="audit.chrome.failed.noReason" />
        )}
      </p>
      <p className="mt-1">
        <FormattedMessage
          id="audit.chrome.failed.retry"
          values={{
            support: (chunks) => <SupportLink>{chunks}</SupportLink>,
          }}
        />
      </p>
    </Alert>
  );
}

function ThinCrawlNotice({
  pagesCrawled,
  hostname,
}: {
  pagesCrawled: number;
  hostname: string;
}) {
  return (
    <Alert
      tone="warning"
      title={
        <FormattedMessage
          id={
            pagesCrawled === 0
              ? "audit.chrome.thinCrawl.noPages"
              : "audit.chrome.thinCrawl.onlyFirstPage"
          }
        />
      }
    >
      <FormattedMessage
        id="audit.chrome.thinCrawl.body"
        values={{
          hostname,
          mono: (chunks) => <code className="text-xs">{chunks}</code>,
          support: (chunks) => <SupportLink>{chunks}</SupportLink>,
        }}
      />
    </Alert>
  );
}

function ResultsSkeleton() {
  return (
    <>
      <HealthSkeleton />
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-80 rounded-2xl" />
    </>
  );
}
