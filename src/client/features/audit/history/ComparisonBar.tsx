import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import type { IssueComparison } from "@/server/features/audit/services/AuditComparisonService";
import {
  crawlDay,
  describeComparisonWindow,
} from "@/client/features/audit/history/comparison-window";
import { cn } from "@/client/ui/lib/utils";
import { Spinner } from "@/client/ui/spinner";

/**
 * Renders the outcome of comparing this crawl against a baseline. The three
 * states are deliberately distinct: "one crawl, nothing to compare" is not the
 * same message as "two crawls, but one has no materialized issues", and neither
 * may be drawn as a real delta of zero.
 *
 * Every change count here is crawl-derived and labelled so — a crawl cannot
 * infer traffic, rankings or backlinks, and later slices attach those under
 * their own `GSC`/`provider` labels onto the same bar shape.
 */
export function ComparisonBar({
  comparison,
  isLoading,
  isError,
}: {
  comparison: IssueComparison | undefined;
  isLoading: boolean;
  isError: boolean;
}) {
  const intl = useIntl();

  if (!comparison) {
    if (isLoading) {
      return (
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <Spinner className="size-3.5" label="" />
          <span>
            {intl.formatMessage({ id: "audit.history.comparisonBar.loading" })}
          </span>
        </div>
      );
    }
    // A failed comparison hides the delta, not the issues. Say so rather than
    // vanishing — otherwise a selected baseline that no longer resolves looks
    // like the bar silently broke.
    if (isError) {
      return (
        <Notice tone="warning">
          {intl.formatMessage({
            id: "audit.history.comparisonBar.compareError",
          })}
        </Notice>
      );
    }
    return null;
  }

  if (comparison.state === "single_snapshot") {
    return (
      <Notice tone="info">
        {intl.formatMessage({
          id: "audit.history.comparisonBar.singleSnapshot",
        })}
      </Notice>
    );
  }

  if (comparison.state === "not_comparable") {
    const baselineDate = comparison.baseline
      ? crawlDay(comparison.baseline.sealedAt)
      : null;
    const message =
      comparison.reason === "baseline_not_materialized"
        ? intl.formatMessage(
            {
              id: "audit.history.comparisonBar.notComparableBaselineNotMaterialized",
            },
            { date: baselineDate },
          )
        : intl.formatMessage({
            id: "audit.history.comparisonBar.notComparableDefault",
          });
    return <Notice tone="warning">{message}</Notice>;
  }

  const { totals, window, resolvedOnlyRules } = comparison;
  const crawlLabels = describeComparisonWindow(window);

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <ChangeChip
          value={totals.added}
          label={intl.formatMessage({
            id: "audit.history.comparisonBar.chipNew",
          })}
          tone="up"
        />
        <ChangeChip
          value={totals.resolved}
          label={intl.formatMessage({
            id: "audit.history.comparisonBar.chipResolved",
          })}
          tone="down"
        />
        <ChangeChip
          value={totals.persisting}
          label={intl.formatMessage({
            id: "audit.history.comparisonBar.chipStillPresent",
          })}
          tone="flat"
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {intl.formatMessage(
          { id: "audit.history.comparisonBar.crawlLabelsLine" },
          { current: crawlLabels.current, baseline: crawlLabels.baseline },
        )}
      </p>
      {resolvedOnlyRules.length > 0 && (
        <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
          {intl.formatMessage({
            id: "audit.history.comparisonBar.fixedSinceThen",
          })}{" "}
          {resolvedOnlyRules
            .map((rule) => rule.fix?.label ?? rule.ruleId)
            .join(", ")}
        </p>
      )}
    </div>
  );
}

function ChangeChip({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "up" | "down" | "flat";
}) {
  const intl = useIntl();
  // No +/− on a zero: "0 new" is a real (measured) count, but "+0" reads as a
  // fabricated increment where nothing changed.
  const sign =
    value === 0 ? "" : tone === "up" ? "+" : tone === "down" ? "−" : "";
  return (
    <span className="flex items-baseline gap-1.5 text-sm">
      <span
        className={cn(
          "font-semibold tabular-nums",
          value > 0 && tone === "up" && "text-amber-700 dark:text-amber-300",
          value > 0 &&
            tone === "down" &&
            "text-emerald-700 dark:text-emerald-300",
        )}
      >
        {sign}
        {intl.formatNumber(value)}
      </span>
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: "info" | "warning";
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "min-w-0 text-[13px] text-pretty",
        tone === "warning"
          ? "text-amber-800 dark:text-amber-300"
          : "text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}
