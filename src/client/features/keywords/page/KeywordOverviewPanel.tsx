import { FormattedMessage, type IntlShape, useIntl } from "react-intl";
import { sortBy } from "remeda";
import { StatBody } from "@/client/components/StatStrip";
import {
  AreaTrendChart,
  IntentBadge,
} from "@/client/features/keywords/components";
import type { MessageId } from "@/client/i18n/messages";
import { Badge, type BadgeTone } from "@/client/ui/badge";
import { cn } from "@/client/ui/lib/utils";
import type { KeywordResearchRow } from "@/types/keywords";

/** The keyword in focus: its key numbers, and how its demand moved. */
export function KeywordOverviewPanel({
  keyword,
}: {
  keyword: KeywordResearchRow;
}) {
  const intl = useIntl();
  const hasTrend = keyword.trend.length > 0;
  const number = (value: number | null, options?: Intl.NumberFormatOptions) =>
    value == null ? "–" : intl.formatNumber(value, options);

  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card shadow-xs",
        hasTrend && "lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
      )}
    >
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 className="min-w-0 text-lg font-semibold tracking-tight break-words">
            {keyword.keyword}
          </h2>
          <IntentBadge intent={keyword.intent} />
        </div>
        <div
          className={cn(
            "mt-5 grid grid-cols-2 gap-x-6 gap-y-5",
            !hasTrend && "sm:grid-cols-4",
          )}
        >
          <div>
            <StatBody
              label={<FormattedMessage id="keywordUi.overview.volume" />}
              value={number(keyword.searchVolume)}
            />
          </div>
          <div>
            <StatBody
              label={<FormattedMessage id="keywordUi.overview.difficulty" />}
              value={<Difficulty value={keyword.keywordDifficulty} />}
            />
          </div>
          <div>
            <StatBody
              label={<FormattedMessage id="keywordUi.overview.cpc" />}
              value={number(keyword.cpc, {
                style: "currency",
                currency: "USD",
              })}
            />
          </div>
          <div>
            <StatBody
              label={<FormattedMessage id="keywordUi.overview.competition" />}
              value={number(keyword.competition, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            />
          </div>
        </div>
      </div>
      {hasTrend ? (
        <div className="min-w-0 border-t border-border px-5 pt-5 pb-3 lg:border-t-0 lg:border-l">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-[13px] font-medium">
              <FormattedMessage id="keywordResearch.results.trendHeading" />
            </h3>
            <span className="text-[13px] text-muted-foreground">
              {formatTrendRange(intl, keyword.trend)}
            </span>
          </div>
          <AreaTrendChart trend={keyword.trend} />
        </div>
      ) : null}
    </section>
  );
}

const DIFFICULTY_LEVELS: {
  upTo: number;
  labelId: MessageId;
  tone: BadgeTone;
}[] = [
  { upTo: 35, labelId: "keywordUi.difficulty.easy", tone: "success" },
  { upTo: 65, labelId: "keywordUi.difficulty.medium", tone: "warning" },
  { upTo: 100, labelId: "keywordUi.difficulty.hard", tone: "danger" },
];

function Difficulty({ value }: { value: number | null }) {
  const intl = useIntl();
  const level = DIFFICULTY_LEVELS.find(
    ({ upTo }) => value != null && value <= upTo,
  );
  if (value == null) return "–";
  return (
    <span className="flex items-center gap-2">
      {intl.formatNumber(value)}
      {level ? (
        <Badge size="sm" tone={level.tone} className="tracking-normal">
          <FormattedMessage id={level.labelId} />
        </Badge>
      ) : null}
    </span>
  );
}

function formatTrendRange(intl: IntlShape, trend: KeywordResearchRow["trend"]) {
  const last12 = sortBy(trend, (item) => item.year * 100 + item.month).slice(
    -12,
  );
  // Month/year only, no day, pinned to UTC so the label never rolls to the
  // adjacent month for a reader west of Greenwich.
  const [start, end] = [last12[0], last12[last12.length - 1]].map((item) =>
    intl.formatDate(Date.UTC(item.year, item.month - 1, 1), {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }),
  );
  return start === end
    ? start
    : intl.formatMessage(
        { id: "keywordResearch.results.trendRange" },
        { start, end },
      );
}
