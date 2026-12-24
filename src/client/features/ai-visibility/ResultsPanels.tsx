import { FormattedMessage, useIntl } from "react-intl";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatModelLabel } from "@/client/features/ai-search/platformLabels";
import type {
  AiVisibilityEngineValue,
  AiVisibilityResults,
} from "@/types/schemas/ai-visibility";
import { NoDataText, RateText } from "./resultCells";

// Stroke colors match the engine accents Prompt Explorer uses.
const ENGINE_COLORS: Record<AiVisibilityEngineValue, string> = {
  chat_gpt: "#10b981",
  claude: "#f97316",
  gemini: "#0ea5e9",
  perplexity: "#8b5cf6",
  google_ai_overview: "#f59e0b",
  google_ai_mode: "#ec4899",
};

const CARD = "rounded-xl border border-base-300 bg-base-100 p-4";

export function OverallCard({ results }: { results: AiVisibilityResults }) {
  const { overall } = results;
  return (
    <section className={CARD}>
      <h2 className="text-sm text-base-content/70">
        <FormattedMessage id="aiVisibility.results.overall" />
      </h2>
      <p className="mt-1 text-3xl font-semibold tabular-nums">
        {overall.rate === null ? <NoDataText /> : <RateText rate={overall} />}
      </p>
      {overall.completed > 0 ? (
        <p className="text-xs text-base-content/60">
          <FormattedMessage
            id="aiVisibility.results.overallHint"
            values={{
              mentioned: overall.mentioned,
              completed: overall.completed,
              runs: results.trend.length,
            }}
          />
        </p>
      ) : null}
    </section>
  );
}

export function TrendCard({
  results,
  engines,
}: {
  results: AiVisibilityResults;
  engines: AiVisibilityEngineValue[];
}) {
  const intl = useIntl();
  const allLabel = intl.formatMessage({ id: "aiVisibility.results.trendAll" });
  const data = results.trend
    .filter((point) => point.overall.completed > 0)
    .map((point) => ({
      date: intl.formatDate(point.createdAt, {
        month: "short",
        day: "numeric",
      }),
      all: point.overall.rate,
      ...Object.fromEntries(
        engines.map((engine) => [engine, point.byEngine[engine]?.rate ?? null]),
      ),
    }));

  return (
    <section className={CARD}>
      <h2 className="mb-3 font-semibold">
        <FormattedMessage id="aiVisibility.results.trend" />
      </h2>
      {data.length === 0 ? (
        <p className="py-8 text-center text-sm text-base-content/60">
          <FormattedMessage id="aiVisibility.results.trendEmpty" />
        </p>
      ) : (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ left: -16, right: 8, top: 4 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11 }}
                tickFormatter={(value: number) => `${value}%`}
              />
              <Tooltip
                formatter={(value) =>
                  typeof value === "number" ? `${value}%` : "—"
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="all"
                name={allLabel}
                stroke="currentColor"
                strokeWidth={2}
                connectNulls
              />
              {engines.map((engine) => (
                <Line
                  key={engine}
                  type="monotone"
                  dataKey={engine}
                  name={formatModelLabel(engine)}
                  stroke={ENGINE_COLORS[engine]}
                  strokeDasharray="4 3"
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function ShareCard({ results }: { results: AiVisibilityResults }) {
  const hasMentions = results.share.some((row) => row.mentions > 0);
  return (
    <section className={CARD}>
      <h2 className="font-semibold">
        <FormattedMessage id="aiVisibility.results.share" />
      </h2>
      <p className="mb-3 text-xs text-base-content/60">
        <FormattedMessage id="aiVisibility.results.shareHint" />
      </p>
      {!hasMentions ? (
        <p className="text-sm text-base-content/60">
          <FormattedMessage id="aiVisibility.results.shareEmpty" />
        </p>
      ) : (
        <ul className="space-y-2">
          {results.share.map((row) => (
            <li key={row.domain} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">
                  {row.name}
                  {row.own ? (
                    <span className="badge badge-primary badge-xs ml-2">
                      <FormattedMessage id="aiVisibility.results.shareYou" />
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 tabular-nums text-base-content/70">
                  {row.sharePct ?? 0}% ·{" "}
                  <FormattedMessage
                    id="aiVisibility.results.shareAnswers"
                    values={{ count: row.mentions }}
                  />
                </span>
              </div>
              <progress
                className={`progress h-1.5 w-full ${row.own ? "progress-primary" : ""}`}
                value={row.sharePct ?? 0}
                max={100}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CitedDomainsCard({
  results,
}: {
  results: AiVisibilityResults;
}) {
  return (
    <section className={CARD}>
      <h2 className="mb-3 font-semibold">
        <FormattedMessage id="aiVisibility.results.cited" />
      </h2>
      {results.citedDomains.length === 0 ? (
        <p className="text-sm text-base-content/60">
          <FormattedMessage id="aiVisibility.results.citedEmpty" />
        </p>
      ) : (
        <ol className="space-y-1.5 text-sm">
          {results.citedDomains.map((row) => (
            <li
              key={row.domain}
              className="flex items-center justify-between gap-2"
            >
              <span className="min-w-0 truncate">
                {row.domain}
                {row.brand ? (
                  <span
                    className={`badge badge-xs ml-2 ${row.brand.own ? "badge-primary" : "badge-warning"}`}
                  >
                    {row.brand.own ? (
                      <FormattedMessage id="aiVisibility.results.citedOwn" />
                    ) : (
                      <FormattedMessage
                        id="aiVisibility.results.citedCompetitor"
                        values={{ name: row.brand.name }}
                      />
                    )}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-xs text-base-content/60">
                <FormattedMessage
                  id="aiVisibility.results.citedAnswers"
                  values={{ count: row.answers }}
                />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
