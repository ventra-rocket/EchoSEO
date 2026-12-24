import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronRight,
  Gauge,
  MoreHorizontal,
  ScanSearch,
  Trash2,
} from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { getAuditHistory } from "@/serverFunctions/audit";
import { Section } from "@/client/components/Page";
import {
  parseAuditTimestamp,
  StatusBadge,
} from "@/client/features/audit/shared";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { Menu } from "@/client/ui/menu";
import { SkeletonList } from "@/client/ui/skeleton";

type History = Awaited<ReturnType<typeof getAuditHistory>>;

export function AuditHistorySection({
  projectId,
  history,
  isLoading,
  onDelete,
  canDelete,
}: {
  projectId: string;
  history: History;
  isLoading: boolean;
  onDelete: (auditId: string) => void;
  canDelete: boolean;
}) {
  const intl = useIntl();
  const [deleting, setDeleting] = useState<History[number] | null>(null);

  if (history.length === 0 && !isLoading) {
    return (
      <Empty
        bordered
        icon={<ScanSearch />}
        title={intl.formatMessage({ id: "audit.chrome.history.empty" })}
        description={intl.formatMessage({
          id: "audit.chrome.history.emptyBody",
        })}
      />
    );
  }

  return (
    <Section
      flush={!isLoading}
      title={intl.formatMessage({ id: "audit.chrome.history.title" })}
    >
      {isLoading ? (
        <SkeletonList rows={3} />
      ) : (
        <ul className="divide-y divide-border">
          {history.map((audit) => (
            <li key={audit.id} className="flex items-center gap-1 pr-3">
              <Link
                to="/p/$projectId/audit"
                params={{ projectId }}
                search={{ auditId: audit.id, tab: "issues" }}
                className="group flex min-w-0 flex-1 items-center gap-3 py-3.5 pr-2 pl-5 outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {audit.startUrl.replace(/^https?:\/\//, "")}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted-foreground tabular-nums">
                    <AuditMeta audit={audit} />
                  </span>
                </span>
                {audit.ranLighthouse ? (
                  <Badge icon={<Gauge />} className="max-sm:hidden">
                    <FormattedMessage id="audit.chrome.history.columnLighthouse" />
                  </Badge>
                ) : null}
                <StatusBadge status={audit.status} />
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
              {/* Read-only members get no action the server would reject. */}
              {canDelete ? (
                <Menu
                  align="end"
                  aria-label={intl.formatMessage({
                    id: "audit.chrome.history.actionsLabel",
                  })}
                  trigger={
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<MoreHorizontal />}
                      aria-label={intl.formatMessage({
                        id: "audit.chrome.history.actionsLabel",
                      })}
                    />
                  }
                  items={[
                    {
                      id: "delete",
                      label: intl.formatMessage({
                        id: "audit.chrome.history.delete",
                      }),
                      icon: <Trash2 />,
                      danger: true,
                    },
                  ]}
                  onSelect={() => setDeleting(audit)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <Dialog
        size="sm"
        open={deleting !== null}
        onOpenChange={() => setDeleting(null)}
        title={intl.formatMessage({ id: "audit.chrome.history.deleteTitle" })}
        description={intl.formatMessage({
          id: "audit.chrome.history.deleteBody",
        })}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              <FormattedMessage id="common.action.cancel" />
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleting) onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              <FormattedMessage id="audit.chrome.history.delete" />
            </Button>
          </>
        }
      />
    </Section>
  );
}

/**
 * `pagesTotal` is the requested ceiling until the crawl replaces it, so a run
 * that fetched nothing used to advertise 5,000 pages. Report what was crawled;
 * while it runs, show it against the current estimate.
 */
function AuditMeta({ audit }: { audit: History[number] }) {
  const intl = useIntl();
  const date = intl.formatDate(parseAuditTimestamp(audit.startedAt), {
    dateStyle: "medium",
  });
  if (audit.status === "running") {
    return (
      <>
        {date} ·{" "}
        {intl.formatMessage(
          { id: "audit.progress.pagesCount" },
          { crawled: audit.pagesCrawled, total: audit.pagesTotal },
        )}
      </>
    );
  }
  return intl.formatMessage(
    { id: "audit.history.baselineSelector.option" },
    { date, count: audit.pagesCrawled },
  );
}
