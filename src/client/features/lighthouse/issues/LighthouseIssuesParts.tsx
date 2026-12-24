import type { ReactNode } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page } from "@/client/components/Page";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { SkeletonList } from "@/client/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/client/ui/tabs";
import type {
  CategoryTab,
  ExportPayload,
  LighthouseIssue,
  LighthouseMetrics,
  LighthouseScores,
} from "./types";
import { LighthouseIssueRow } from "./LighthouseIssueRow";
import { LighthouseIssuesSummary } from "./LighthouseIssuesSummary";
import { ExportMenu } from "./LighthouseIssuesExportMenu";
import {
  categoryLabel,
  parseLighthouseTimestamp,
  SEVERITY_TONE,
  severityLabel,
} from "./utils";
import { categoryTabs } from "./types";

/** The screen's frame: which page was tested, when, and its scores. */
export function LighthouseIssuesPage({
  backLabel,
  onBack,
  scannedAt,
  finalUrl,
  scores,
  metrics,
  severityCounts,
  children,
}: {
  backLabel: string;
  onBack: () => void;
  scannedAt?: string;
  finalUrl?: string;
  scores?: LighthouseScores | null;
  metrics?: LighthouseMetrics | null;
  severityCounts: { critical: number; warning: number; info: number };
  children?: ReactNode;
}) {
  const intl = useIntl();

  return (
    <Page
      back={
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          icon={<ArrowLeft />}
          onClick={onBack}
        >
          <FormattedMessage
            id="lighthouseIssues.header.backTo"
            values={{ backLabel }}
          />
        </Button>
      }
      title={intl.formatMessage({ id: "lighthouseIssues.header.title" })}
      description={
        <>
          <span className="block break-all">
            {finalUrl ??
              intl.formatMessage({ id: "lighthouseIssues.header.loadingUrl" })}
          </span>
          <span className="mt-0.5 block text-[13px]">
            {scannedAt ? (
              <FormattedMessage
                id="lighthouseIssues.header.scanned"
                values={{
                  date: intl.formatDate(parseLighthouseTimestamp(scannedAt), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                }}
              />
            ) : (
              <FormattedMessage id="lighthouseIssues.header.loadingScanTime" />
            )}
          </span>
        </>
      }
      actions={(["critical", "warning", "info"] as const).map((severity) => (
        <Badge
          key={severity}
          size="lg"
          dot
          tone={
            severityCounts[severity] > 0 ? SEVERITY_TONE[severity] : "neutral"
          }
        >
          {severityLabel(intl, severity)}{" "}
          {intl.formatNumber(severityCounts[severity])}
        </Badge>
      ))}
    >
      <LighthouseIssuesSummary scores={scores} metrics={metrics} />
      {children}
    </Page>
  );
}

export function LighthouseIssuesToolbar({
  category,
  categoryCounts,
  selectedCategoryLabel,
  isBusy,
  visibleIssues,
  allIssues,
  onCategoryChange,
  onCopy,
  onExport,
  onExportCsv,
  onExportSheets,
}: {
  category: CategoryTab;
  categoryCounts: Record<CategoryTab, number>;
  selectedCategoryLabel: string;
  isBusy: boolean;
  visibleIssues: LighthouseIssue[];
  allIssues: LighthouseIssue[];
  onCategoryChange: (next: CategoryTab) => void;
  onCopy: (data: ExportPayload, toastMessage: string) => void;
  onExport: (data: ExportPayload) => void;
  onExportCsv: (issues: LighthouseIssue[], variant: "all" | "current") => void;
  onExportSheets: (
    issues: LighthouseIssue[],
    variant: "all" | "current",
  ) => void;
}) {
  const exportCurrentCategory: ExportPayload =
    category === "all" ? { mode: "issues" } : { mode: "category", category };

  return (
    <div className="flex flex-col gap-3 border-b border-border px-4 py-3 md:flex-row md:items-center md:justify-between">
      <CategoryTabs
        category={category}
        categoryCounts={categoryCounts}
        onCategoryChange={onCategoryChange}
      />
      <ExportMenu
        allIssues={allIssues}
        selectedCategoryLabel={selectedCategoryLabel}
        exportCurrentCategory={exportCurrentCategory}
        isBusy={isBusy}
        onCopy={onCopy}
        onExport={onExport}
        onExportCsv={onExportCsv}
        onExportSheets={onExportSheets}
        visibleIssues={visibleIssues}
      />
    </div>
  );
}

function CategoryTabs({
  category,
  categoryCounts,
  onCategoryChange,
}: {
  category: CategoryTab;
  categoryCounts: Record<CategoryTab, number>;
  onCategoryChange: (next: CategoryTab) => void;
}) {
  const intl = useIntl();

  return (
    <Tabs
      variant="pill"
      className="min-w-0"
      value={category}
      onValueChange={(next) => {
        const chosen = categoryTabs.find((tab) => tab === next);
        if (chosen) onCategoryChange(chosen);
      }}
    >
      <TabsList
        className="max-w-full"
        aria-label={intl.formatMessage({
          id: "lighthouseIssues.list.column.category",
        })}
      >
        {categoryTabs.map((tab) => (
          <TabsTrigger
            key={tab}
            value={tab}
            badge={intl.formatNumber(categoryCounts[tab])}
          >
            {categoryLabel(intl, tab)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function LighthouseIssueList({
  issues,
  isLoading,
  emptyMessage,
}: {
  issues: LighthouseIssue[];
  isLoading: boolean;
  emptyMessage?: string;
}) {
  const intl = useIntl();

  if (isLoading) {
    return (
      <div className="p-5">
        <SkeletonList
          rows={5}
          label={intl.formatMessage({ id: "lighthouseIssues.list.loading" })}
        />
      </div>
    );
  }
  if (!issues.length) {
    return (
      <Empty
        icon={<CheckCircle2 />}
        title={
          emptyMessage ??
          intl.formatMessage({ id: "lighthouseIssues.list.emptyDefault" })
        }
      />
    );
  }
  return (
    <div>
      <div className="px-2 py-1">
        <table className="table w-full table-fixed table-sm">
          <colgroup>
            <col className="w-9" />
            <col />
            <col className="hidden w-36 sm:table-column" />
            <col className="hidden w-32 md:table-column" />
            <col className="w-16" />
          </colgroup>
          <thead>
            <tr>
              <th>
                <span className="sr-only">
                  <FormattedMessage id="lighthouseIssues.list.column.severity" />
                </span>
              </th>
              <th>
                <FormattedMessage id="lighthouseIssues.list.column.issue" />
              </th>
              <th className="hidden sm:table-cell">
                <FormattedMessage id="lighthouseIssues.list.column.category" />
              </th>
              <th className="hidden text-right md:table-cell">
                <FormattedMessage id="lighthouseIssues.list.column.impact" />
              </th>
              <th className="text-right">
                <FormattedMessage id="lighthouseIssues.list.column.score" />
              </th>
            </tr>
          </thead>
          <tbody>
            {issues.map((issue, issueIndex) => (
              <LighthouseIssueRow
                key={`${issue.category}-${issue.auditKey}-${issueIndex}`}
                issue={issue}
              />
            ))}
          </tbody>
        </table>
      </div>
      {/* Discloses that the Issue column is Lighthouse's own English report
          text while everything around it is EchoSEO's own copy. See the scope
          note atop lighthouseIssues.ts. */}
      <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
        <FormattedMessage id="lighthouseIssues.list.providerNotice" />
      </p>
    </div>
  );
}
