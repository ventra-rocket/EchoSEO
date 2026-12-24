import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Badge } from "@/client/ui/badge";
import { cn } from "@/client/ui/lib/utils";
import type {
  GscImportCandidate,
  GscImportRow,
} from "@/server/features/gsc/services/GscSiteImportService";

// Message ids, not sentences: the block reason is resolved through react-intl
// at render, matching GSC_FAILURE_COPY in SitePicker.tsx.
const BLOCK_LABEL_ID: Record<
  NonNullable<GscImportCandidate["block"]>,
  MessageId
> = {
  already_imported: "gsc.import.block.alreadyImported",
  unverified: "gsc.import.block.unverified",
  unsupported: "gsc.import.block.unsupported",
  path_scoped: "gsc.import.block.pathScoped",
};

export function CandidateRow({
  candidate,
  checked,
  disabled,
  onToggle,
}: {
  candidate: GscImportCandidate;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const intl = useIntl();
  const blocked = candidate.block !== null;

  return (
    <li>
      <label
        className={cn(
          "flex flex-wrap items-start gap-3 px-4 py-3 sm:flex-nowrap",
          blocked
            ? "text-muted-foreground"
            : "cursor-pointer transition-colors hover:bg-muted/50",
        )}
      >
        <input
          type="checkbox"
          className="checkbox checkbox-sm mt-0.5"
          checked={checked}
          disabled={disabled || blocked}
          onChange={onToggle}
        />
        <span className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-0">
          <span className="block truncate text-sm font-medium">
            {candidate.siteUrl}
          </span>
          <span className="block text-[13px] text-muted-foreground">
            {candidate.host
              ? intl.formatMessage(
                  { id: "gsc.import.candidate.propertyMeta" },
                  {
                    kind: intl.formatMessage({
                      id:
                        candidate.kind === "domain"
                          ? "gsc.import.candidate.kind.domain"
                          : "gsc.import.candidate.kind.urlPrefix",
                    }),
                    host: candidate.host,
                  },
                )
              : candidate.block === "path_scoped"
                ? intl.formatMessage({
                    id: "gsc.import.candidate.pathScopedReason",
                  })
                : intl.formatMessage({
                    id: "gsc.import.candidate.notCrawlable",
                  })}
          </span>
        </span>
        {candidate.block ? (
          <Badge className="max-w-48 shrink-0 max-sm:ml-8 sm:max-w-32">
            <span className="truncate">
              {candidate.block === "already_imported" &&
              candidate.existingProjectName
                ? candidate.existingProjectName
                : intl.formatMessage({ id: BLOCK_LABEL_ID[candidate.block] })}
            </span>
          </Badge>
        ) : null}
      </label>
    </li>
  );
}

const AUDIT_LABEL_ID: Record<GscImportRow["audit"], MessageId | null> = {
  not_requested: null,
  started: "gsc.import.outcome.auditStarted",
  throttled: "gsc.import.outcome.auditThrottled",
  unavailable: "gsc.import.outcome.auditUnavailable",
};

/** What happened to one property, with its reason. */
export function OutcomeRow({ row }: { row: GscImportRow }) {
  const intl = useIntl();
  const auditLabelId = AUDIT_LABEL_ID[row.audit];
  const reason =
    row.outcome === "created"
      ? intl.formatMessage(
          { id: "gsc.import.outcome.created" },
          { host: row.host },
        )
      : row.outcome === "skipped_duplicate"
        ? intl.formatMessage({ id: "gsc.import.outcome.duplicate" })
        : (row.detail ??
          intl.formatMessage({ id: "gsc.import.outcome.failedDefault" }));
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      {row.outcome === "created" ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
      ) : row.outcome === "failed" ? (
        <XCircle className="mt-0.5 size-4 shrink-0 text-error" />
      ) : (
        <MinusCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {row.siteUrl}
        </span>
        <span className="block text-[13px] text-muted-foreground">
          {reason}
          {row.outcome === "created" && row.detail ? ` · ${row.detail}` : null}
          {auditLabelId ? intl.formatMessage({ id: auditLabelId }) : null}
        </span>
      </span>
    </li>
  );
}
