import { useState } from "react";
import { useIntl } from "react-intl";
import { Camera, ExternalLink } from "lucide-react";
import { extractPathname } from "@/client/features/audit/shared";
import { IssueEvidenceScreenshot } from "@/client/features/audit/issues/IssueEvidenceScreenshot";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";

interface IssueOccurrence {
  id: string;
  url: string;
  /** Null when the crawled URL is not a plain http(s) URL and must not be linked. */
  safeUrl: string | null;
  status: string;
  evidence: Array<{ key: string; value: string }>;
}

/**
 * Affected URLs for one rule, with the evidence that rule recorded and, for a
 * linkable http(s) URL, an on-demand full-page capture one click away.
 *
 * Everything here came off a third-party website. It is rendered as JSX text
 * children, which React escapes, never through `dangerouslySetInnerHTML`. The
 * URL is only linked (and only offered a capture) when the server resolved it to
 * an http(s) URL: a crawled `javascript:` URL is shown as text so it cannot
 * execute from an authenticated session.
 */
export function IssueEvidenceList({
  auditId,
  projectId,
  occurrences,
}: {
  auditId: string;
  projectId: string;
  occurrences: IssueOccurrence[];
}) {
  // One capture panel open at a time. The query behind it is lazy, so a row's
  // evidence is only fetched (and only ever captured) when its panel is opened.
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const intl = useIntl();

  return (
    <ul className="mt-1 divide-y divide-border">
      {occurrences.map((occurrence) => {
        const expanded = expandedId === occurrence.id;
        const failed = occurrence.status === "fail";
        return (
          <li key={occurrence.id} className="py-3">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <UrlLabel url={occurrence.url} safeUrl={occurrence.safeUrl} />
                <Evidence evidence={occurrence.evidence} />
              </div>
              <Badge tone={failed ? "danger" : "warning"}>
                {intl.formatMessage({
                  id: failed
                    ? "audit.issues.evidence.statusFail"
                    : "audit.issues.evidence.statusWarn",
                })}
              </Badge>
              {occurrence.safeUrl && (
                <Button
                  variant="ghost"
                  size="xs"
                  icon={<Camera />}
                  className={expanded ? "text-primary" : undefined}
                  aria-label={intl.formatMessage({
                    id: expanded
                      ? "audit.issues.evidence.hideEvidence"
                      : "audit.issues.evidence.showEvidence",
                  })}
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : occurrence.id)}
                />
              )}
            </div>
            {expanded && (
              <div className="mt-2 rounded-xl bg-muted/50 px-3.5 py-1.5">
                <IssueEvidenceScreenshot
                  auditId={auditId}
                  projectId={projectId}
                  url={occurrence.url}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function UrlLabel({ url, safeUrl }: { url: string; safeUrl: string | null }) {
  if (!safeUrl) {
    return (
      <span className="text-[13px] break-all text-muted-foreground">{url}</span>
    );
  }

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-1 text-[13.5px] font-medium hover:underline"
      title={url}
    >
      <span className="truncate">{extractPathname(url)}</span>
      <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
    </a>
  );
}

function Evidence({
  evidence,
}: {
  evidence: Array<{ key: string; value: string }>;
}) {
  if (evidence.length === 0) return null;

  return (
    <dl className="mt-1 space-y-0.5 text-xs">
      {evidence.map((field) => (
        <div key={field.key} className="flex gap-1.5">
          <dt className="shrink-0 text-muted-foreground">{field.key}:</dt>
          <dd className="min-w-0 break-all">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}
