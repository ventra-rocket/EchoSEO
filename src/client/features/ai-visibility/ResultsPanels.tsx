import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { ShareBarRow } from "@/client/features/ai-search/components/ShareBarRow";
import {
  formatModelLabel,
  MODEL_COLORS,
} from "@/client/features/ai-search/platformLabels";
import { Badge } from "@/client/ui/badge";
import { Chart } from "@/client/ui/chart/chart";
import type {
  AiVisibilityEngineValue,
  AiVisibilityResults,
} from "@/types/schemas/ai-visibility";

export function TrendCard({
  results,
  engines,
}: {
  results: AiVisibilityResults;
  engines: AiVisibilityEngineValue[];
}) {
  const intl = useIntl();
  const points = results.trend.filter((point) => point.overall.completed > 0);

  return (
    <Section title={<FormattedMessage id="aiVisibility.results.trend" />}>
      {points.length === 0 ? (
        <p className="flex min-h-40 items-center justify-center text-center text-sm text-muted-foreground">
          <FormattedMessage id="aiVisibility.results.trendEmpty" />
        </p>
      ) : (
        <Chart
          type="line"
          endDot
          focusSeries
          height={240}
          x="createdAt"
          label={intl.formatMessage({ id: "aiVisibility.results.trend" })}
          data={points.map((point) => ({
            createdAt: point.createdAt,
            all: point.overall.rate,
            ...Object.fromEntries(
              engines.map((engine) => [
                engine,
                point.byEngine[engine]?.rate ?? null,
              ]),
            ),
          }))}
          series={[
            {
              key: "all",
              label: intl.formatMessage({
                id: "aiVisibility.results.trendAll",
              }),
              color: "var(--color-foreground)",
            },
            ...engines.map((engine) => ({
              key: engine,
              label: formatModelLabel(engine),
              color: MODEL_COLORS[engine],
              dashed: true,
            })),
          ]}
          domain={[0, 100]}
          format={(value) =>
            intl.formatNumber(value / 100, { style: "percent" })
          }
          formatX={(date) =>
            intl.formatDate(date, { month: "short", day: "numeric" })
          }
        />
      )}
    </Section>
  );
}

export function ShareCard({ results }: { results: AiVisibilityResults }) {
  const intl = useIntl();
  const hasMentions = results.share.some((row) => row.mentions > 0);
  return (
    <Section
      flush
      title={<FormattedMessage id="aiVisibility.results.share" />}
      description={<FormattedMessage id="aiVisibility.results.shareHint" />}
    >
      {hasMentions ? (
        <ul className="divide-y divide-border">
          {results.share.map((row) => (
            <ShareBarRow
              key={row.domain}
              name={row.name}
              isOwn={row.own}
              ownLabel={<FormattedMessage id="aiVisibility.results.shareYou" />}
              barPct={row.sharePct ?? 0}
              count={
                <FormattedMessage
                  id="aiVisibility.results.shareAnswers"
                  values={{ count: row.mentions }}
                />
              }
              share={intl.formatNumber((row.sharePct ?? 0) / 100, {
                style: "percent",
              })}
            />
          ))}
        </ul>
      ) : (
        <p className="px-5 py-8 text-sm text-muted-foreground">
          <FormattedMessage id="aiVisibility.results.shareEmpty" />
        </p>
      )}
    </Section>
  );
}

export function CitedDomainsCard({
  results,
}: {
  results: AiVisibilityResults;
}) {
  return (
    <Section
      flush
      title={<FormattedMessage id="aiVisibility.results.cited" />}
      description={<FormattedMessage id="aiVisibility.results.citedHint" />}
    >
      {results.citedDomains.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted-foreground">
          <FormattedMessage id="aiVisibility.results.citedEmpty" />
        </p>
      ) : (
        <ol className="divide-y divide-border">
          {results.citedDomains.map((row) => (
            <li
              key={row.domain}
              className="flex items-center gap-3 px-5 py-3 text-sm"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 truncate">{row.domain}</span>
                {row.brand ? (
                  <Badge size="sm" tone={row.brand.own ? "success" : "warning"}>
                    {row.brand.own ? (
                      <FormattedMessage id="aiVisibility.results.citedOwn" />
                    ) : (
                      <FormattedMessage
                        id="aiVisibility.results.citedCompetitor"
                        values={{ name: row.brand.name }}
                      />
                    )}
                  </Badge>
                ) : null}
              </span>
              <span className="ml-auto flex-none text-[13px] text-muted-foreground tabular-nums">
                <FormattedMessage
                  id="aiVisibility.results.shareAnswers"
                  values={{ count: row.answers }}
                />
              </span>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
