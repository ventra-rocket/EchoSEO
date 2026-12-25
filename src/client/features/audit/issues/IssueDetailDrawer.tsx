import { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { listAuditIssues } from "@/serverFunctions/audit-issues";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import {
  ISSUES_PAGE_SIZE,
  totalPageCount,
  toOffset,
  type IssueFixText,
} from "@/client/features/audit/issues/issue-filters";
import { IssueEvidenceList } from "@/client/features/audit/issues/IssueEvidenceList";
import { AiExplanationPanel } from "@/client/features/audit/issues/AiExplanationPanel";
import { SeverityBadge } from "@/client/features/audit/issues/SeverityBadge";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { SkeletonList } from "@/client/ui/skeleton";

export interface SelectedRule {
  ruleId: string;
  label: string;
  severity: string;
  urlCount: number;
  /**
   * Carried from the summary rather than read off the first occurrence: the
   * guidance must not disappear when the reader pages past the first page, and
   * a rule with no rows on the current page still has to explain itself.
   */
  fix: IssueFixText | null;
}

/**
 * One rule's remediation guidance plus its affected URLs, in a panel on the
 * right.
 *
 * The fix steps, the quote and the source link all come from the rule catalog
 * via the server. This panel never writes advice of its own, so what a reader
 * acts on stays traceable to the Google documentation the rule cites.
 *
 * Paging is server-side: a large crawl can produce far more occurrences than
 * belong in a browser.
 */
export function IssueDetailDrawer({
  auditId,
  projectId,
  rule,
  onClose,
}: {
  auditId: string;
  projectId: string;
  rule: SelectedRule;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const intl = useIntl();

  const query = useQuery({
    queryKey: [
      "audit-issue-occurrences",
      projectId,
      auditId,
      rule.ruleId,
      page,
    ],
    queryFn: () =>
      listAuditIssues({
        data: {
          projectId,
          auditId,
          ruleId: rule.ruleId,
          limit: ISSUES_PAGE_SIZE,
          offset: toOffset(page),
        },
      }),
    placeholderData: keepPreviousData,
  });

  // `total` falls back to the summary's count so the header does not flash "0
  // affected URLs" while the first page is still loading.
  const total = query.data?.total ?? rule.urlCount;
  const pageCount = totalPageCount(total);

  return (
    <Dialog
      open
      onOpenChange={onClose}
      title={rule.label}
      actions={<SeverityBadge severity={rule.severity} />}
      className="my-0 mr-0 h-dvh max-h-none w-full max-w-2xl rounded-none border-y-0 border-r-0 max-sm:border-l-0"
      bodyClassName="flex-1 divide-y divide-border border-t border-border"
    >
      {rule.fix && <RemediationPanel fix={rule.fix} />}

      {/* Below the cited steps on purpose: commentary, not the citation. */}
      <AiExplanationPanel
        auditId={auditId}
        projectId={projectId}
        ruleId={rule.ruleId}
      />

      <section className="px-5 py-4">
        <h3 className="text-[15px] font-semibold tracking-tight">
          <FormattedMessage
            id="audit.issues.detail.affectedCount"
            values={{ count: total }}
          />
        </h3>
        {query.isError ? (
          <div className="mt-3">
            <QueryErrorAlert
              message={intl.formatMessage({
                id: "audit.issues.detail.loadError",
              })}
              onRetry={() => void query.refetch()}
              isRetrying={query.isFetching}
            />
          </div>
        ) : query.isLoading ? (
          <SkeletonList rows={4} className="mt-3" />
        ) : (
          <>
            <IssueEvidenceList
              auditId={auditId}
              projectId={projectId}
              occurrences={query.data?.occurrences ?? []}
            />
            {pageCount > 1 && (
              <Pagination
                page={page}
                pageCount={pageCount}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </section>
    </Dialog>
  );
}

function RemediationPanel({ fix }: { fix: IssueFixText }) {
  return (
    <section className="space-y-4 px-5 py-4">
      <p className="text-sm leading-relaxed text-pretty">{fix.problem}</p>

      <div>
        <h3 className="text-[15px] font-semibold tracking-tight">
          <FormattedMessage id="audit.issues.detail.howToFixIt" />
        </h3>
        <ol className="mt-3 space-y-3">
          {fix.fixSteps.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm leading-relaxed">
              <span
                aria-hidden
                className="mt-px grid size-5.5 flex-none place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums"
              >
                {index + 1}
              </span>
              <span className="min-w-0 break-words">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <blockquote className="border-l-2 border-border pl-3 text-[13px] leading-relaxed text-muted-foreground">
        &ldquo;{fix.guideQuote}&rdquo;
      </blockquote>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <a
          href={fix.googleSourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2 inline-flex items-center gap-1"
        >
          <FormattedMessage id="audit.issues.detail.googleDocumentation" />
          <ExternalLink className="size-3" />
        </a>
        <span>
          <FormattedMessage
            id="audit.issues.detail.sourceLastChecked"
            values={{ date: fix.lastReviewedDate }}
          />
        </span>
        {/* Some rules have no translation yet. Saying so beats letting English
            text pass as the reader's language. */}
        {!fix.localized && (
          <span>
            <FormattedMessage id="audit.issues.detail.englishFallback" />
          </span>
        )}
      </div>
    </section>
  );
}

function Pagination({
  page,
  pageCount,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <span className="text-[13px] text-muted-foreground tabular-nums">
        <FormattedMessage
          id="audit.issues.detail.pageOf"
          values={{ page, pageCount }}
        />
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <FormattedMessage id="audit.issues.detail.previous" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <FormattedMessage id="audit.issues.detail.next" />
        </Button>
      </div>
    </div>
  );
}
