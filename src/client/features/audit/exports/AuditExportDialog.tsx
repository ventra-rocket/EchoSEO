import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileArchive, FilePen, FileText } from "lucide-react";
import { useIntl } from "react-intl";
import { getAuditAccess } from "@/serverFunctions/audit";
import {
  listAuditExports,
  requestAuditExport,
} from "@/serverFunctions/audit-exports";
import type { AuditExportJobView } from "@/server/features/audit/services/AuditExportService";
import type { IssueFilters } from "@/client/features/audit/issues/issue-filters";
import {
  AUDIT_EXPORT_FORMATS,
  REPORT_LOCALES,
  type AuditExportFormat,
  type ReportLocale,
} from "@/shared/audit-export-format";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";
import { Button, buttonClass } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { Spinner } from "@/client/ui/spinner";

/** Export format labels — audit-export-specific, so they live beside the panel
 * rather than in `@/shared/audit-export-format`, which server code also reads. */
const FORMAT_LABEL_ID: Record<AuditExportFormat, MessageId> = {
  zip: "audit.exports.format.zip",
  pdf: "audit.exports.format.pdf",
  doc: "audit.exports.format.doc",
};

const FORMAT_ICON: Record<AuditExportFormat, ReactNode> = {
  pdf: <FileText />,
  doc: <FilePen />,
  zip: <FileArchive />,
};

/** Report-language option labels. Endonyms — reuses the same ids the
 * top-bar LanguageSwitcher uses, so "English"/"Tiếng Việt" read identically
 * everywhere rather than drifting into a second translation. */
const REPORT_LOCALE_LABEL_ID: Record<ReportLocale, MessageId> = {
  en: "language.english",
  vi: "language.vietnamese",
};

/**
 * Request and download issue exports for an audit, behind one button.
 *
 * Only a caller who can investigate sees the trigger. The job list is read when
 * the dialog opens.
 */
export function AuditExportDialog({
  auditId,
  projectId,
  filters,
}: {
  auditId: string;
  projectId: string;
  filters: IssueFilters;
}) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const access = useQuery({
    queryKey: ["audit-access", projectId],
    queryFn: () => getAuditAccess({ data: { projectId } }),
  });

  if (!access.data?.canLaunch) return null;

  return (
    <>
      <Button
        variant="secondary"
        icon={<Download />}
        className="max-sm:self-start"
        onClick={() => setOpen(true)}
      >
        {intl.formatMessage({ id: "audit.exports.heading" })}
      </Button>
      <Dialog
        sheet
        open={open}
        onOpenChange={setOpen}
        title={intl.formatMessage({ id: "audit.exports.dialogTitle" })}
        description={intl.formatMessage({ id: "audit.exports.subheading" })}
        bodyClassName="border-t border-border mt-2"
      >
        {open ? (
          <ExportBody
            auditId={auditId}
            projectId={projectId}
            filters={filters}
          />
        ) : null}
      </Dialog>
    </>
  );
}

/**
 * An export bundles the current (filtered) issue view into a file built
 * asynchronously by a Workflow and stored in private R2. The list shows recent
 * jobs and a download link once a job is ready; the link addresses the artifact
 * by job id through the authorized endpoint, never an R2 URL.
 */
function ExportBody({
  auditId,
  projectId,
  filters,
}: {
  auditId: string;
  projectId: string;
  filters: IssueFilters;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const listKey = ["audit-exports", projectId, auditId];
  // Report language. Only the rendered formats read it — the ZIP carries rule
  // ids, not prose, so the control sits beside the buttons that use it.
  const [reportLocale, setReportLocale] = useState<ReportLocale>("en");

  const jobs = useQuery({
    queryKey: listKey,
    queryFn: () => listAuditExports({ data: { projectId, auditId } }),
    // Poll only while a build is in flight AND still recent: a job wedged in
    // queued/processing (a terminated instance, a deploy mid-build) must not
    // make this tab poll forever. Stale non-ready jobs are reconciled by the
    // retention sweep in a later slice.
    refetchInterval: (query) =>
      (query.state.data ?? []).some(
        (job) =>
          (job.status === "queued" || job.status === "processing") &&
          isRecent(job.createdAt),
      )
        ? 3000
        : false,
  });

  const request = useMutation({
    mutationFn: ({
      format,
      locale,
    }: {
      format: AuditExportFormat;
      locale: ReportLocale;
    }) =>
      requestAuditExport({
        data: {
          projectId,
          auditId,
          issueGroup: filters.group,
          severity: filters.severity,
          format,
          locale,
        },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listKey }),
  });

  const list = jobs.data ?? [];

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-5 py-3">
        <span className="text-[13px] font-medium">
          {intl.formatMessage({ id: "audit.exports.reportLanguageLabel" })}
        </span>
        <SegmentedControl
          aria-label={intl.formatMessage({
            id: "audit.exports.reportLanguageLabel",
          })}
          value={reportLocale}
          onValueChange={(value) => {
            const picked = REPORT_LOCALES.find((option) => option === value);
            if (picked) setReportLocale(picked);
          }}
          options={REPORT_LOCALES.map((option) => ({
            value: option,
            label: intl.formatMessage({ id: REPORT_LOCALE_LABEL_ID[option] }),
          }))}
        />
      </div>
      <ul className="divide-y divide-border border-t border-border">
        {AUDIT_EXPORT_FORMATS.map((format) => (
          <li key={format} className="flex items-center gap-3 px-5 py-2.5">
            <span
              aria-hidden
              className="text-muted-foreground [&_svg]:size-4.5"
            >
              {FORMAT_ICON[format]}
            </span>
            <span className="min-w-0 flex-1 text-sm">
              {intl.formatMessage({ id: FORMAT_LABEL_ID[format] })}
            </span>
            <Button
              variant="secondary"
              size="sm"
              loading={
                request.isPending && request.variables?.format === format
              }
              disabled={request.isPending}
              aria-label={intl.formatMessage(
                { id: "audit.exports.createFormat" },
                {
                  format: intl.formatMessage({ id: FORMAT_LABEL_ID[format] }),
                },
              )}
              onClick={() => request.mutate({ format, locale: reportLocale })}
            >
              {intl.formatMessage({ id: "audit.exports.create" })}
            </Button>
          </li>
        ))}
      </ul>

      {request.isError && (
        <div className="px-5 pb-4">
          <Alert tone="danger">
            {getLocalizedErrorMessage(
              intl,
              request.error,
              intl.formatMessage({ id: "audit.exports.startError" }),
            )}
          </Alert>
        </div>
      )}

      {list.length > 0 && (
        <div className="border-t border-border bg-muted/30">
          <h3 className="px-5 pt-3 pb-1 text-[13px] font-medium">
            {intl.formatMessage({ id: "audit.exports.recent" })}
          </h3>
          <ul className="divide-y divide-border">
            {list.map((job) => (
              <ExportRow key={job.id} job={job} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function ExportRow({ job }: { job: AuditExportJobView }) {
  const intl = useIntl();
  return (
    <li className="flex items-center gap-3 px-5 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px]">
          {intl.formatMessage({ id: FORMAT_LABEL_ID[job.format] })}
          {job.format === "zip"
            ? null
            : ` · ${intl.formatMessage({ id: REPORT_LOCALE_LABEL_ID[job.locale] })}`}
        </span>
        <span className="block text-xs text-muted-foreground tabular-nums">
          {formatTime(job.createdAt)}
        </span>
      </span>
      <StatusLabel job={job} />
      {job.downloadable ? (
        <a
          href={`/api/audit/exports/download?jobId=${encodeURIComponent(job.id)}`}
          className={buttonClass("secondary", "sm")}
        >
          <Download />
          {intl.formatMessage({ id: "audit.exports.download" })}
        </a>
      ) : null}
    </li>
  );
}

function StatusLabel({ job }: { job: AuditExportJobView }) {
  const intl = useIntl();
  if (job.status === "queued" || job.status === "processing") {
    return (
      <Badge tone="info" icon={<Spinner label="" />}>
        {intl.formatMessage({ id: "audit.exports.status.building" })}
      </Badge>
    );
  }
  if (job.status === "failed") {
    return (
      <span className="max-w-48 text-right text-xs text-red-700 dark:text-red-300">
        {job.errorMessage ??
          intl.formatMessage({ id: "audit.exports.status.failedDefault" })}
      </span>
    );
  }
  if (
    job.status === "expired" ||
    (job.status === "ready" && !job.downloadable)
  ) {
    return (
      <Badge>
        {intl.formatMessage({ id: "audit.exports.status.expired" })}
      </Badge>
    );
  }
  // ready + downloadable
  return (
    <span className="text-xs text-muted-foreground tabular-nums">
      {intl.formatMessage(
        { id: "audit.exports.status.issueCount" },
        { count: job.rowCount ?? 0 },
      )}
    </span>
  );
}

/** Stop polling a build that has been in flight longer than this. */
const ACTIVE_POLL_MAX_AGE_MS = 15 * 60 * 1000;

function isRecent(createdAt: string): boolean {
  // createdAt is D1's UTC `YYYY-MM-DD HH:MM:SS`; parse it as UTC to compare.
  const ms = Date.parse(`${createdAt.replace(" ", "T")}Z`);
  return Number.isFinite(ms) && Date.now() - ms < ACTIVE_POLL_MAX_AGE_MS;
}

function formatTime(iso: string): string {
  // createdAt may be a SQLite `YYYY-MM-DD HH:MM:SS` string; show the date + time
  // without assuming a timezone-suffixed ISO value.
  return iso.replace("T", " ").slice(0, 16);
}
