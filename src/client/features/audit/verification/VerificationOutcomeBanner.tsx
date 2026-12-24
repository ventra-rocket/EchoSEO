import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { StatBody } from "@/client/components/StatStrip";
import { Alert } from "@/client/ui/alert";
import { getAuditVerificationOutcome } from "@/serverFunctions/audit";

/**
 * On a re-crawl launched to verify fixes, summarizes what happened to the issues
 * the baseline crawl had found: resolved, still present, inconclusive (its URL
 * was not re-crawled, so the fix can't be confirmed), and regressions. Renders
 * nothing for an ordinary crawl (no baseline).
 */
export function VerificationOutcomeBanner({
  projectId,
  auditId,
}: {
  projectId: string;
  auditId: string;
}) {
  const intl = useIntl();
  const query = useQuery({
    queryKey: ["audit-verification", projectId, auditId],
    queryFn: () =>
      getAuditVerificationOutcome({ data: { projectId, auditId } }),
  });

  const data = query.data;
  if (!data || data.state === "no_baseline") return null;
  if (data.state === "pending") {
    return (
      <Alert>
        <FormattedMessage id="audit.verification.pending" />
      </Alert>
    );
  }
  if (data.state === "baseline_unavailable") {
    return (
      <Alert>
        <FormattedMessage id="audit.verification.baselineUnavailable" />
      </Alert>
    );
  }

  const { counts, inconclusive, truncated } = data.outcome;
  const baselineDate = data.baseline.completedAt
    ? intl.formatDate(data.baseline.completedAt, { dateStyle: "medium" })
    : null;

  const stats = [
    {
      icon: <CheckCircle2 className="text-emerald-600 dark:text-emerald-400" />,
      label: intl.formatMessage({ id: "audit.verification.stats.resolved" }),
      value: counts.resolved,
    },
    {
      icon: <AlertTriangle className="text-amber-600 dark:text-amber-400" />,
      label: intl.formatMessage({
        id: "audit.verification.stats.stillPresent",
      }),
      value: counts.stillPresent,
    },
    {
      icon: <HelpCircle />,
      label: intl.formatMessage({
        id: "audit.verification.stats.inconclusive",
      }),
      value: counts.inconclusive,
    },
    {
      icon: <ShieldAlert className="text-red-600 dark:text-red-400" />,
      label: intl.formatMessage({ id: "audit.verification.stats.regressions" }),
      value: counts.regressions,
    },
  ];

  return (
    <Section
      flush
      title={intl.formatMessage({ id: "audit.verification.title" })}
      description={
        baselineDate
          ? intl.formatMessage(
              { id: "audit.verification.baselineDate" },
              { date: baselineDate },
            )
          : undefined
      }
    >
      <div className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-card px-5 py-4">
            <StatBody {...stat} value={intl.formatNumber(stat.value)} />
          </div>
        ))}
      </div>

      {counts.inconclusive > 0 && (
        <div className="border-t border-border">
          <p className="px-5 py-3 text-[13px] text-muted-foreground">
            <FormattedMessage id="audit.verification.inconclusiveNote" />
            {truncated ? (
              <>
                {" "}
                <FormattedMessage id="audit.verification.inconclusiveTruncated" />
              </>
            ) : null}
            :
          </p>
          <ul className="max-h-40 divide-y divide-border overflow-y-auto border-t border-border text-[13px]">
            {inconclusive.map((issue) => (
              <li
                key={`${issue.ruleId}\n${issue.url}`}
                className="truncate px-5 py-2"
                title={issue.url}
              >
                {issue.url}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
