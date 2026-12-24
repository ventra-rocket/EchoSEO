import { useQuery } from "@tanstack/react-query";
import { useIntl, type IntlShape } from "react-intl";
import { RefreshCw } from "lucide-react";
import { Page } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import {
  DEFAULT_FILTER_INPUT,
  reportQueryOptions,
} from "@/client/features/search-performance/searchPerformanceQueries";
import { SearchTrend } from "@/client/features/search-performance/SearchTrend";
import { Button } from "@/client/ui/button";
import { Skeleton } from "@/client/ui/skeleton";
import { TrafficDropBanner } from "@/client/features/search-improvement/TrafficDropBanner";
import { getProjectCommandCenter } from "@/serverFunctions/command-center";
import {
  DataHealthCard,
  NextActionCard,
  PriorityQueue,
} from "./CommandCenterCards";
import { SignalCards } from "./CommandCenterSignalCards";
import {
  buildCommandCenterView,
  type AuditProgressView,
} from "./command-center-view-model";

export function ProjectCommandCenterPage({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const query = useQuery({
    queryKey: ["project-command-center", projectId],
    queryFn: () => getProjectCommandCenter({ data: { projectId } }),
    staleTime: 0,
  });

  // `isPending`, not `isLoading`: a paused fetch (offline, or a query resumed
  // after remount) leaves isLoading false while data is still undefined, which
  // fell through to the load-error card instead of the skeleton.
  if (query.isPending) return <CommandCenterLoadingState />;

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-7xl p-4 md:p-8">
        <QueryErrorAlert
          message={intl.formatMessage({ id: "commandCenter.loadError" })}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      </div>
    );
  }

  const { data } = query;
  const view = buildCommandCenterView(data);

  return (
    <main aria-busy={query.isFetching}>
      <Page
        back={
          <p className="text-[13px] text-muted-foreground">
            {intl.formatMessage({ id: "commandCenter.eyebrow" })}
          </p>
        }
        title={<span data-ph-mask>{data.project.name}</span>}
        description={
          <>
            <span data-ph-mask>
              {data.project.domain ??
                intl.formatMessage({ id: "commandCenter.noDomain" })}
            </span>
            {" · "}
            {auditFreshnessLabel(intl, view.auditProgress)}
          </>
        }
        actions={
          <Button
            variant="secondary"
            size="lg"
            icon={<RefreshCw />}
            loading={query.isFetching}
            aria-label={intl.formatMessage({ id: "commandCenter.refreshAria" })}
            onClick={() => void query.refetch()}
          >
            {intl.formatMessage({ id: "commandCenter.refresh" })}
          </Button>
        }
      >
        <TrafficDropBanner projectId={projectId} />
        <NextActionCard
          nextAction={view.nextAction}
          projectId={projectId}
          criticalCount={data.audit.criticalIssueCount}
          highCount={data.audit.highIssueCount}
          onRetry={() => void query.refetch()}
        />
        <SignalCards projectId={projectId} view={view} />
        {view.gsc.state === "connected" ? (
          <ProjectSearchTrend projectId={projectId} />
        ) : null}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <DataHealthCard view={view} projectId={projectId} />
          <PriorityQueue issues={view.issues} projectId={projectId} />
        </div>
        <footer className="text-[13px] text-pretty text-muted-foreground">
          <span className="font-medium text-foreground">
            {intl.formatMessage({ id: "commandCenter.provenance.title" })}
          </span>
          {" · "}
          {intl.formatMessage({ id: "commandCenter.provenance.body" })}{" "}
          {intl.formatMessage({
            id: view.dataForSeoConfigured
              ? "commandCenter.provenance.dataForSeoConfigured"
              : "commandCenter.provenance.dataForSeoNotConfigured",
          })}
        </footer>
      </Page>
    </main>
  );
}

/** The last 28 days of Search Console. Loaded apart, because it waits for Google. */
function ProjectSearchTrend({ projectId }: { projectId: string }) {
  const { data: report } = useQuery(
    reportQueryOptions(projectId, DEFAULT_FILTER_INPUT),
  );
  return report?.connected ? (
    <SearchTrend report={report} showPosition />
  ) : null;
}

function auditFreshnessLabel(
  intl: IntlShape,
  progress: AuditProgressView,
): string {
  switch (progress.state) {
    case "unavailable":
      return intl.formatMessage({
        id: "commandCenter.freshness.auditUnavailable",
      });
    case "none":
      return intl.formatMessage({ id: "commandCenter.freshness.auditNone" });
    case "queued":
      return intl.formatMessage({
        id: "commandCenter.freshness.auditQueued",
      });
    case "running":
      return intl.formatMessage(
        { id: "commandCenter.freshness.auditRunning" },
        { crawled: progress.pagesCrawled, total: progress.pagesTotal },
      );
    case "failed":
      return intl.formatMessage({
        id: "commandCenter.freshness.auditFailed",
      });
    case "completed":
      return progress.completedAtIso
        ? intl.formatMessage(
            { id: "commandCenter.freshness.auditCompleted" },
            {
              date: intl.formatDate(progress.completedAtIso, {
                dateStyle: "medium",
              }),
            },
          )
        : intl.formatMessage({
            id: "commandCenter.freshness.auditCompletedUnknown",
          });
  }
}

function CommandCenterLoadingState() {
  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 md:p-8" aria-busy="true">
      <Skeleton className="h-16 w-64" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </main>
  );
}
