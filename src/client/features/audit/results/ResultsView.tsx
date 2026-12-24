import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Clock, FileText, Gauge, Link2 } from "lucide-react";
import { useIntl } from "react-intl";
import { StatStrip } from "@/client/components/StatStrip";
import {
  exportPages,
  exportPerformance,
  fetchAllAuditPages,
} from "@/client/features/audit/results/export";
import type { AuditResultsData } from "@/client/features/audit/results/types";
import { AuditExportDialog } from "@/client/features/audit/exports/AuditExportDialog";
import { isLighthouseFailure } from "@/client/features/audit/results/AuditResultsTableFilterLogic";
import { AuditHealthSummary } from "@/client/features/audit/results/AuditHealthSummary";
import { CrawlNotices } from "@/client/features/audit/results/CrawlNotices";
import {
  ExportDropdown,
  PagesTable,
  PerformanceTable,
} from "@/client/features/audit/results/ResultsTables";
import { AllIssuesTab } from "@/client/features/audit/issues/AllIssuesTab";
import { PageChangesPanel } from "@/client/features/audit/history/PageChangesPanel";
import { AuditSearchSignalsPanel } from "@/client/features/audit/search/AuditSearchSignalsPanel";
import { AuditReferringDomainsPanel } from "@/client/features/audit/search/AuditReferringDomainsPanel";
import { useIssueSummary } from "@/client/features/audit/issues/useIssueSummary";
import type { IssueFilters } from "@/client/features/audit/issues/issue-filters";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/client/ui/tabs";
import type { AuditTab } from "@/types/schemas/audit";

export function ResultsView({
  projectId,
  data,
  onTabChange,
  tab,
  issueFilters,
  onIssueFiltersChange,
  verification,
}: {
  projectId: string;
  data: AuditResultsData;
  tab: string;
  onTabChange: (tab: AuditTab) => void;
  issueFilters: IssueFilters;
  onIssueFiltersChange: (filters: Partial<IssueFilters>) => void;
  /** What a re-crawl found out about the earlier fixes. */
  verification?: ReactNode;
}) {
  const { audit, pageCount, lighthouse } = data;
  const intl = useIntl();
  const tabsRef = useRef<HTMLDivElement>(null);
  const failedTests = lighthouse.filter(isLighthouseFailure).length;

  // Which tabs this audit can actually back with data. Performance disappears
  // when Lighthouse never ran; Issues is always offered because "issues were
  // never materialized" is itself a state the tab has to report, and hiding the
  // tab would make a failed materializer invisible. Search is always offered
  // for the same reason: "Search Console isn't connected" is a state it reports.
  const availableTabs: Array<{ tab: AuditTab; label: string; badge?: string }> =
    [
      {
        tab: "issues",
        label: intl.formatMessage({ id: "audit.results.tab.allIssues" }),
      },
      {
        tab: "pages",
        label: intl.formatMessage({ id: "audit.results.tab.pages" }),
        badge: intl.formatNumber(pageCount),
      },
      ...(lighthouse.length > 0
        ? [
            {
              tab: "performance" as const,
              label: intl.formatMessage({
                id: "audit.results.tab.performance",
              }),
              badge: intl.formatNumber(lighthouse.length),
            },
          ]
        : []),
      {
        tab: "search",
        label: intl.formatMessage({ id: "audit.results.tab.search" }),
      },
    ];

  // A tab the URL asks for but this audit cannot show falls back to Pages
  // rather than rendering an empty shell.
  const activeTab: AuditTab =
    availableTabs.find((entry) => entry.tab === tab)?.tab ?? "pages";

  return (
    <>
      <AuditHealthSummary
        projectId={projectId}
        auditId={audit.id}
        // The issues tab says the same thing right below.
        showPending={activeTab !== "issues"}
        onShowIssues={() => {
          onTabChange("issues");
          tabsRef.current?.scrollIntoView({ block: "start" });
        }}
      />

      {verification}

      <StatStrip
        stats={[
          {
            icon: <FileText />,
            label: intl.formatMessage({
              id: "audit.results.stats.pagesCrawled",
            }),
            value: intl.formatNumber(audit.pagesCrawled),
          },
          {
            icon: <Link2 />,
            label: intl.formatMessage({ id: "audit.results.stats.totalUrls" }),
            value: intl.formatNumber(pageCount),
          },
          {
            icon: <Clock />,
            label: intl.formatMessage({
              id: "audit.results.stats.avgResponse",
            }),
            value: `${intl.formatNumber(data.averageResponseMs)} ms`,
          },
          {
            icon: <Gauge />,
            label: intl.formatMessage({
              id: "audit.results.stats.lighthouseTests",
            }),
            value: intl.formatNumber(lighthouse.length),
            detail:
              failedTests > 0
                ? intl.formatMessage(
                    { id: "audit.results.stats.lighthouseFailed" },
                    { count: failedTests },
                  )
                : undefined,
          },
        ]}
      />

      <CrawlNotices audit={audit} throttledCount={data.throttledCount} />

      <div
        ref={tabsRef}
        className="min-w-0 scroll-mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
      >
        <Tabs
          variant="pill"
          className="gap-0"
          value={activeTab}
          onValueChange={(next) => {
            const chosen = availableTabs.find((entry) => entry.tab === next);
            if (chosen) onTabChange(chosen.tab);
          }}
        >
          <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <TabsList
              aria-label={intl.formatMessage({ id: "audit.chrome.heading" })}
              className="max-w-full"
            >
              {availableTabs.map((entry) => (
                <TabsTrigger
                  key={entry.tab}
                  value={entry.tab}
                  badge={entry.badge}
                >
                  {entry.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabExport
              projectId={projectId}
              data={data}
              activeTab={activeTab}
              issueFilters={issueFilters}
            />
          </div>

          <TabsContent value="issues">
            <AllIssuesTab
              auditId={audit.id}
              projectId={projectId}
              filters={issueFilters}
              onFiltersChange={onIssueFiltersChange}
            />
          </TabsContent>
          <TabsContent value="pages">
            <PageChangesPanel auditId={audit.id} projectId={projectId} />
            <PagesTable
              projectId={projectId}
              auditId={audit.id}
              totalPages={pageCount}
            />
          </TabsContent>
          <TabsContent value="performance">
            <PerformanceTable
              auditId={audit.id}
              projectId={projectId}
              lighthouse={lighthouse}
            />
          </TabsContent>
          <TabsContent value="search" className="divide-y divide-border">
            <SearchBlock
              title={intl.formatMessage({
                id: "audit.results.search.consoleTitle",
              })}
              note={intl.formatMessage({
                id: "audit.results.search.consoleTag",
              })}
            >
              <AuditSearchSignalsPanel
                auditId={audit.id}
                projectId={projectId}
              />
            </SearchBlock>
            <SearchBlock
              title={intl.formatMessage({
                id: "audit.results.search.referringDomainsTitle",
              })}
              note={intl.formatMessage({
                id: "audit.results.search.referringDomainsTag",
              })}
            >
              <AuditReferringDomainsPanel
                auditId={audit.id}
                projectId={projectId}
                startUrl={audit.startUrl}
              />
            </SearchBlock>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

function SearchBlock({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section className="p-5">
      <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
      <p className="mt-0.5 mb-4 text-[13px] text-muted-foreground">{note}</p>
      {children}
    </section>
  );
}

/**
 * Pages and Performance export their full sets. Issues have their own export
 * flow, built on the server, and Search is live Search Console data.
 */
function TabExport({
  projectId,
  data,
  activeTab,
  issueFilters,
}: {
  projectId: string;
  data: AuditResultsData;
  activeTab: AuditTab;
  issueFilters: IssueFilters;
}) {
  const intl = useIntl();
  const [isExporting, setIsExporting] = useState(false);
  const summary = useIssueSummary(projectId, data.audit.id).data;

  if (activeTab === "issues") {
    // Nothing to export until the analysis has found something.
    return summary?.materializedAt && summary.rollups.length > 0 ? (
      <AuditExportDialog
        auditId={data.audit.id}
        projectId={projectId}
        filters={issueFilters}
      />
    ) : null;
  }
  if (activeTab === "search") return null;
  return (
    <ExportDropdown
      isExporting={isExporting}
      onExport={(format) => {
        if (activeTab === "performance") {
          exportPerformance(data.lighthouse, format);
          return;
        }
        setIsExporting(true);
        fetchAllAuditPages(projectId, data.audit.id)
          .then((pages) => exportPages(pages, format))
          .catch(() =>
            toast.error(
              intl.formatMessage({ id: "audit.results.export.failed" }),
            ),
          )
          .finally(() => setIsExporting(false));
      }}
    />
  );
}
