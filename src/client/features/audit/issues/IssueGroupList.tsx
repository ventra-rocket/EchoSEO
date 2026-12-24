import { ChevronRight, SearchX } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  compareSeverity,
  translatedGroupLabel,
  type IssueFilters,
  type IssueFixText,
} from "@/client/features/audit/issues/issue-filters";
import {
  SeverityBadge,
  severityLabel,
} from "@/client/features/audit/issues/SeverityBadge";
import type { SelectedRule } from "@/client/features/audit/issues/IssueDetailDrawer";
import type { RuleDelta } from "@/server/features/audit/history/issue-delta";
import { Badge } from "@/client/ui/badge";
import { Empty } from "@/client/ui/empty";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { Select } from "@/client/ui/select";
import { sort } from "remeda";

export interface Rollup {
  ruleId: string;
  issueGroup: string;
  severity: string;
  urlCount: number;
  fix: IssueFixText | null;
}

const ANY = "";

/**
 * The issue list, most severe first: one block per severity, one row per rule.
 *
 * Only severities and groups present in the data are offered. A group the audit
 * has no rules for is absent rather than shown with a count of zero; the tab
 * states in words which coverage is missing, because a zero here would read as
 * a measurement we never took.
 */
export function IssueGroupList({
  rollups,
  deltaByRule,
  filters,
  onFiltersChange,
  onSelectRule,
}: {
  rollups: Rollup[];
  /**
   * Per-rule change counts against a baseline crawl. Present only once a
   * comparison resolves; absent means "no baseline", which renders no badges
   * rather than zeros.
   */
  deltaByRule?: Record<string, RuleDelta>;
  filters: IssueFilters;
  onFiltersChange: (filters: Partial<IssueFilters>) => void;
  onSelectRule: (rule: SelectedRule) => void;
}) {
  const intl = useIntl();
  const severities = sort(
    [...new Set(rollups.map((rollup) => rollup.severity))],
    compareSeverity,
  );
  const groups = [...new Set(rollups.map((rollup) => rollup.issueGroup))];
  const visible = rollups.filter(
    (rollup) =>
      (!filters.severity || rollup.severity === filters.severity) &&
      (!filters.group || rollup.issueGroup === filters.group),
  );

  return (
    <div>
      {severities.length > 1 || groups.length > 1 ? (
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          {severities.length > 1 ? (
            <SegmentedControl
              aria-label={intl.formatMessage({
                id: "audit.issues.groupList.severity",
              })}
              size="sm"
              className="self-start"
              value={filters.severity ?? ANY}
              onValueChange={(severity) =>
                onFiltersChange({ ...filters, severity: severity || undefined })
              }
              options={[
                {
                  value: ANY,
                  label: intl.formatMessage({
                    id: "audit.issues.groupList.anySeverity",
                  }),
                },
                ...severities.map((severity) => ({
                  value: severity,
                  label: severityLabel(intl, severity),
                })),
              ]}
            />
          ) : null}
          {groups.length > 1 ? (
            <Select
              className="sm:w-56"
              aria-label={intl.formatMessage({
                id: "audit.issues.groupList.group",
              })}
              value={filters.group ?? ANY}
              onChange={(event) =>
                onFiltersChange({
                  ...filters,
                  group: event.target.value || undefined,
                })
              }
              options={[
                {
                  value: ANY,
                  label: intl.formatMessage({
                    id: "audit.issues.groupList.allGroups",
                  }),
                },
                ...groups.map((group) => ({
                  value: group,
                  label: translatedGroupLabel(intl, group),
                })),
              ]}
            />
          ) : null}
        </div>
      ) : null}

      {visible.length === 0 ? (
        <Empty
          size="sm"
          role="status"
          icon={<SearchX />}
          title={intl.formatMessage({
            id: "audit.issues.groupList.emptyFiltered",
          })}
        />
      ) : null}

      {severities.map((severity) => (
        <SeverityBlock
          key={severity}
          severity={severity}
          rules={visible.filter((rollup) => rollup.severity === severity)}
          deltaByRule={deltaByRule}
          onSelectRule={onSelectRule}
        />
      ))}
    </div>
  );
}

function SeverityBlock({
  severity,
  rules,
  deltaByRule,
  onSelectRule,
}: {
  severity: string;
  rules: Rollup[];
  deltaByRule?: Record<string, RuleDelta>;
  onSelectRule: (rule: SelectedRule) => void;
}) {
  if (rules.length === 0) return null;
  return (
    <section className="border-b border-border last:border-b-0">
      <header className="flex items-center justify-between gap-3 bg-muted/40 px-5 py-2.5">
        <h3>
          <SeverityBadge severity={severity} />
        </h3>
        <span className="text-[13px] text-muted-foreground tabular-nums">
          <FormattedMessage
            id="audit.issues.groupList.summary"
            values={{
              issueCount: rules.length,
              urlCount: rules.reduce((sum, rule) => sum + rule.urlCount, 0),
            }}
          />
        </span>
      </header>
      <ul className="divide-y divide-border">
        {rules.map((rule) => (
          <li key={rule.ruleId}>
            <IssueRuleRow
              rule={rule}
              delta={deltaByRule?.[rule.ruleId]}
              onSelect={onSelectRule}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One rule: what is wrong, where it belongs, how many pages, and a way in. */
export function IssueRuleRow({
  rule,
  delta,
  showSeverity = false,
  onSelect,
}: {
  rule: Rollup;
  delta?: RuleDelta;
  showSeverity?: boolean;
  onSelect: (rule: SelectedRule) => void;
}) {
  const intl = useIntl();
  // The rule catalog is server-only, so the resolved label travels with the
  // rollup. The id is the honest fallback if a rule ever outlives its catalog
  // entry.
  const label = rule.fix?.label ?? rule.ruleId;
  return (
    <button
      type="button"
      className="group flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
      onClick={() =>
        onSelect({
          ruleId: rule.ruleId,
          label,
          severity: rule.severity,
          urlCount: rule.urlCount,
          fix: rule.fix,
        })
      }
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-pretty">{label}</span>
        <span className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          {showSeverity ? <SeverityBadge severity={rule.severity} /> : null}
          {translatedGroupLabel(intl, rule.issueGroup)}
        </span>
      </span>
      <RuleChangeBadges delta={delta} />
      <span className="flex-none text-[13px] text-muted-foreground tabular-nums">
        <FormattedMessage
          id="audit.issues.groupList.urlCount"
          values={{ count: rule.urlCount }}
        />
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </button>
  );
}

/**
 * New/resolved counts for one rule against the baseline crawl. Only non-zero
 * sides are drawn: a rule with no change shows nothing rather than "+0", which
 * would read as a measurement where there was none.
 */
function RuleChangeBadges({ delta }: { delta: RuleDelta | undefined }) {
  const intl = useIntl();
  if (!delta || (delta.added === 0 && delta.resolved === 0)) return null;

  return (
    <span className="flex flex-none items-center gap-1">
      {delta.added > 0 && (
        <Badge
          size="sm"
          tone="warning"
          title={intl.formatMessage({
            id: "audit.issues.groupList.newSinceBaseline",
          })}
        >
          +{delta.added}
        </Badge>
      )}
      {delta.resolved > 0 && (
        <Badge
          size="sm"
          tone="success"
          title={intl.formatMessage({
            id: "audit.issues.groupList.resolvedSinceBaseline",
          })}
        >
          −{delta.resolved}
        </Badge>
      )}
    </span>
  );
}
