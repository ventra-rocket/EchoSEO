import { useId, useState, type ReactNode } from "react";
import { useIntl, type IntlShape } from "react-intl";
import {
  ChevronRight,
  ExternalLink,
  FileWarning,
  Info,
  TriangleAlert,
} from "lucide-react";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { categoryLabel, severityLabel } from "./utils";
import type { LighthouseIssue } from "./types";

export function LighthouseIssueRow({ issue }: { issue: LighthouseIssue }) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const hasDetails = !!(issue.description || issue.items.length > 0);

  const title = (
    <>
      {/* Lighthouse's own audit title and displayValue: the exact sentence
          Lighthouse wrote, not EchoSEO's copy. Rendered exactly as received;
          see the notice under the table for the on-screen disclosure. */}
      <span className="block text-sm leading-snug font-medium">
        {issue.title}
      </span>
      {issue.displayValue ? (
        <span className="mt-0.5 block text-[13px] font-normal text-muted-foreground">
          {issue.displayValue}
        </span>
      ) : null}
    </>
  );

  return (
    <tr
      className={hasDetails ? "cursor-pointer" : undefined}
      onClick={() => hasDetails && setOpen(!open)}
    >
      <td className="py-3 pr-0 align-top">
        <SeverityIcon
          severity={issue.severity}
          label={severityLabel(intl, issue.severity)}
        />
      </td>
      <td className="py-3 align-top">
        {hasDetails ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? detailsId : undefined}
            className={cn(
              "flex w-full cursor-pointer items-start gap-2 rounded-md text-left",
              focusRing,
            )}
            onClick={(event) => {
              event.stopPropagation();
              setOpen(!open);
            }}
          >
            <span className="min-w-0 flex-1">{title}</span>
            <ChevronRight
              aria-hidden
              className={cn(
                "mt-0.5 size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
          </button>
        ) : (
          title
        )}
        {open ? <IssueDetails id={detailsId} issue={issue} /> : null}
      </td>
      <td className="hidden py-3 align-top text-[13px] text-muted-foreground sm:table-cell">
        {categoryLabel(intl, issue.category)}
      </td>
      <td className="hidden py-3 text-right align-top text-[13px] text-muted-foreground tabular-nums md:table-cell">
        {issue.impactMs ? formatImpactMs(intl, issue.impactMs) : null}
        {issue.impactMs && issue.impactBytes ? " / " : null}
        {issue.impactBytes ? formatImpactBytes(intl, issue.impactBytes) : null}
      </td>
      <td className="py-3 text-right align-top text-[13px] tabular-nums">
        {issue.score != null ? intl.formatNumber(issue.score) : null}
      </td>
    </tr>
  );
}

/** Clicks here are for its own links and list, not for closing the row. */
function IssueDetails({ id, issue }: { id: string; issue: LighthouseIssue }) {
  const intl = useIntl();
  return (
    <div
      id={id}
      className="mt-2 cursor-auto space-y-3"
      onClick={(event) => event.stopPropagation()}
    >
      {issue.description ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {renderInlineMarkdown(issue.description)}
        </p>
      ) : null}
      {issue.items.length > 0 ? (
        <details className="text-[13px]">
          <summary className="w-fit cursor-pointer font-medium">
            {intl.formatMessage(
              { id: "lighthouseIssues.row.affectedItems" },
              { count: issue.items.length },
            )}
          </summary>
          <div className="mt-2 space-y-1.5">
            {issue.items.map((item, itemIndex) => (
              <pre
                key={`${issue.auditKey}-${itemIndex}`}
                className="overflow-x-auto rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed"
              >
                {item}
              </pre>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

/**
 * `ms`/`bytes` are raw numbers EchoSEO reads out of the stored payload's
 * `details.overallSavingsMs`/`overallSavingsBytes` (see
 * lighthouseStoredPayload.ts), not Lighthouse's own pre-formatted text — the
 * displayed `issue.displayValue` string is Lighthouse's, but this compact
 * "impact" cell is EchoSEO's own composition, so it goes through
 * `intl.formatNumber` rather than a hand-rolled `.toFixed()` suffix.
 * `unitDisplay: "narrow"` keeps the dense table cell tight ("290ms", "3.1s")
 * in English; Vietnamese has no narrower form for these units than the full
 * word, so it renders "290 mili giây" regardless — CLDR's own answer for
 * what actually reads clearly in that locale, not a compromise this code
 * makes.
 */
function formatImpactMs(intl: IntlShape, ms: number): string {
  if (ms >= 1000) {
    return intl.formatNumber(ms / 1000, {
      style: "unit",
      unit: "second",
      unitDisplay: "narrow",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return intl.formatNumber(ms, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
  });
}

/** Same reasoning as `formatImpactMs` above, for `issue.impactBytes`. */
function formatImpactBytes(intl: IntlShape, bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return intl.formatNumber(bytes / (1024 * 1024), {
      style: "unit",
      unit: "megabyte",
      unitDisplay: "narrow",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  if (bytes >= 1024) {
    return intl.formatNumber(bytes / 1024, {
      style: "unit",
      unit: "kilobyte",
      unitDisplay: "narrow",
      maximumFractionDigits: 0,
    });
  }
  return intl.formatNumber(bytes, {
    style: "unit",
    unit: "byte",
    unitDisplay: "narrow",
  });
}

function renderInlineMarkdown(markdown: string): ReactNode {
  const linkPattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match = linkPattern.exec(markdown);

  while (match) {
    const [raw, label, href] = match;
    const index = match.index;

    if (index > cursor) {
      nodes.push(markdown.slice(cursor, index));
    }

    nodes.push(
      <a
        key={`${href}-${index}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline underline-offset-2"
      >
        {label}
        <ExternalLink className="ml-1 inline size-3" />
      </a>,
    );

    cursor = index + raw.length;
    match = linkPattern.exec(markdown);
  }

  if (cursor < markdown.length) {
    nodes.push(markdown.slice(cursor));
  }

  return nodes.length ? nodes : markdown;
}

const SEVERITY_ICON = {
  critical: {
    Icon: FileWarning,
    className: "bg-red-500/12 text-red-700 dark:text-red-300",
  },
  warning: {
    Icon: TriangleAlert,
    className: "bg-amber-500/14 text-amber-800 dark:text-amber-300",
  },
  info: {
    Icon: Info,
    className: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  },
} as const;

function SeverityIcon({
  severity,
  label,
}: {
  severity: LighthouseIssue["severity"];
  label: string;
}) {
  const { Icon, className } = SEVERITY_ICON[severity];
  return (
    <span
      title={label}
      className={cn("grid size-5.5 place-items-center rounded-full", className)}
    >
      <Icon aria-hidden className="size-3" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
