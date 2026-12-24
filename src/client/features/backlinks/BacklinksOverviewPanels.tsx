import { useMemo } from "react";
import { FormattedMessage, useIntl, type IntlShape } from "react-intl";
import { Section } from "@/client/components/Page";
import { StatStrip } from "@/client/components/StatStrip";
import type { MessageId } from "@/client/i18n/messages";
import { HeaderHelpLabel } from "@/client/features/keywords/components";
import {
  BacklinksNewLostChart,
  BacklinksTrendChart,
} from "./BacklinksPageCharts";
import type { BacklinksOverviewData } from "./backlinksPageTypes";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";

type SummaryStat = {
  id: string;
  label: string;
  value: string;
  description: string;
};

type SummaryStatPrecision = "integer" | "decimal";

type SummaryStatDef = {
  id: string;
  labelId: MessageId;
  descriptionId: MessageId;
  precision: SummaryStatPrecision;
  value: (summary: BacklinksOverviewData["summary"]) => number | null;
};

// Labels/descriptions/precision for each summary card. Values come straight
// off `data.summary`; formatting and the message catalog live here rather
// than in backlinksPageUtils.ts's buildSummaryStats so every displayed word
// goes through the active IntlShape instead of a hardcoded English string.
const SUMMARY_STAT_DEFS: SummaryStatDef[] = [
  {
    id: "backlinks",
    labelId: "backlinksOverview.summary.backlinks.label",
    descriptionId: "backlinksOverview.summary.backlinks.description",
    precision: "integer",
    value: (summary) => summary.backlinks,
  },
  {
    id: "referringDomains",
    labelId: "backlinksOverview.summary.referringDomains.label",
    descriptionId: "backlinksOverview.summary.referringDomains.description",
    precision: "integer",
    value: (summary) => summary.referringDomains,
  },
  {
    id: "referringPages",
    labelId: "backlinksOverview.summary.referringPages.label",
    descriptionId: "backlinksOverview.summary.referringPages.description",
    precision: "integer",
    value: (summary) => summary.referringPages,
  },
  {
    id: "rank",
    labelId: "backlinksOverview.summary.rank.label",
    descriptionId: "backlinksOverview.summary.rank.description",
    precision: "integer",
    value: (summary) => summary.rank,
  },
  {
    id: "backlinksSpamScore",
    labelId: "backlinksOverview.summary.backlinksSpamScore.label",
    descriptionId: "backlinksOverview.summary.backlinksSpamScore.description",
    precision: "decimal",
    value: (summary) => summary.backlinksSpamScore,
  },
  {
    id: "brokenBacklinks",
    labelId: "backlinksOverview.summary.brokenBacklinks.label",
    descriptionId: "backlinksOverview.summary.brokenBacklinks.description",
    precision: "integer",
    value: (summary) => summary.brokenBacklinks,
  },
  {
    id: "brokenPages",
    labelId: "backlinksOverview.summary.brokenPages.label",
    descriptionId: "backlinksOverview.summary.brokenPages.description",
    precision: "integer",
    value: (summary) => summary.brokenPages,
  },
  {
    id: "targetSpamScore",
    labelId: "backlinksOverview.summary.targetSpamScore.label",
    descriptionId: "backlinksOverview.summary.targetSpamScore.description",
    precision: "decimal",
    value: (summary) => summary.targetSpamScore,
  },
];

/** Mirrors the old formatNumber (rounded, grouped) / formatDecimal (0 or 1
 * fraction digit past 100) precision rules, through IntlShape instead of a
 * bare Intl.NumberFormat/toFixed call so the grouping and decimal separator
 * follow the active locale. */
function formatSummaryValue(
  intl: IntlShape,
  value: number | null,
  precision: SummaryStatPrecision,
): string {
  if (value == null) return "-";
  if (precision === "integer") return intl.formatNumber(Math.round(value));
  const fractionDigits = value >= 100 ? 0 : 1;
  return intl.formatNumber(value, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

function buildOverviewSummaryStats(
  intl: IntlShape,
  data: BacklinksOverviewData,
): SummaryStat[] {
  return SUMMARY_STAT_DEFS.map((def) => ({
    id: def.id,
    label: intl.formatMessage({ id: def.labelId }),
    description: intl.formatMessage({ id: def.descriptionId }),
    value: formatSummaryValue(intl, def.value(data.summary), def.precision),
  }));
}

/** formatRelativeTimestamp's un-parseable-date fallback, through IntlShape. */
function formatUpdatedAt(intl: IntlShape, value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return intl.formatMessage({
      id: "backlinksOverview.overview.updatedFallback",
    });
  }
  return intl.formatDate(parsed, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** How many of the stats lead; the rest are link health, set smaller below. */
const LEAD_STATS = 4;

export function BacklinksOverviewPanels({
  data,
}: {
  data: BacklinksOverviewData;
}) {
  const intl = useIntl();
  const summaryStats = useMemo(
    () => buildOverviewSummaryStats(intl, data),
    [intl, data],
  );

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted-foreground">
          <span className="text-[15px] font-semibold tracking-tight break-all text-foreground">
            {data.displayTarget}
          </span>
          <Badge>
            <FormattedMessage
              id={
                data.scope === "domain"
                  ? "backlinksOverview.scope.domain"
                  : "backlinksOverview.scope.page"
              }
            />
          </Badge>
          <FormattedMessage
            id="backlinksOverview.overview.updated"
            values={{ date: formatUpdatedAt(intl, data.fetchedAt) }}
          />
        </div>
        <StatStrip
          label={data.displayTarget}
          stats={summaryStats.slice(0, LEAD_STATS).map((stat) => ({
            label: (
              <HeaderHelpLabel label={stat.label} helpText={stat.description} />
            ),
            value: stat.value,
          }))}
        />
        <dl className="grid gap-x-8 rounded-2xl border border-border bg-card px-5 py-2 shadow-xs sm:grid-cols-2 xl:grid-cols-4">
          {summaryStats.slice(LEAD_STATS).map((stat) => (
            <div
              key={stat.id}
              className="flex items-center justify-between gap-3 py-2 text-[13px]"
            >
              <dt className="text-muted-foreground">
                <HeaderHelpLabel
                  label={stat.label}
                  helpText={stat.description}
                />
              </dt>
              <dd className="text-sm font-semibold tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {data.scope === "page" ? (
        <Alert>
          <FormattedMessage id="backlinksOverview.overview.pageScopeNotice" />
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Section
            title={intl.formatMessage({
              id: "backlinksOverview.chart.growth.title",
            })}
            description={intl.formatMessage({
              id: "backlinksOverview.chart.growth.description",
            })}
          >
            <BacklinksTrendChart data={data.trends} />
          </Section>
          <Section
            title={intl.formatMessage({
              id: "backlinksOverview.chart.newVsLost.title",
            })}
            description={intl.formatMessage({
              id: "backlinksOverview.chart.newVsLost.description",
            })}
          >
            <BacklinksNewLostChart data={data.newLostTrends} />
          </Section>
        </div>
      )}
    </>
  );
}
