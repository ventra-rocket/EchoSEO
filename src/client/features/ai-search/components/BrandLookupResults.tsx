import { SearchX } from "lucide-react";
import { FormattedMessage, useIntl, type IntlShape } from "react-intl";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { InfoTip } from "@/client/features/ai-search/components/InfoTip";
import { Alert } from "@/client/ui/alert";
import { Badge } from "@/client/ui/badge";
import { Empty } from "@/client/ui/empty";
import { cn } from "@/client/ui/lib/utils";
import { BrandLookupMentionTrendCard } from "@/client/features/ai-search/components/BrandLookupMentionTrendCard";
import { BrandLookupShareOfVoice } from "@/client/features/ai-search/components/BrandLookupShareOfVoice";
import { CitationTabsCard } from "@/client/features/ai-search/components/BrandLookupCitationsCard";
import {
  formatPlatformLabel,
  PLATFORM_DOT_CLASS,
} from "@/client/features/ai-search/platformLabels";
import type { BrandLookupResult } from "@/types/schemas/ai-search";

type Props = {
  result: BrandLookupResult;
  projectId: string;
};

type PlatformRow = BrandLookupResult["perPlatform"][number];
type MetricKey = "mentions" | "aiSearchVolume";

const TARGET_TYPE_LABEL_ID: Record<
  BrandLookupResult["detectedTargetType"],
  MessageId
> = {
  domain: "aiBrandLookup.results.targetType.domain",
  keyword: "aiBrandLookup.results.targetType.keyword",
};

export function BrandLookupResults({ result, projectId }: Props) {
  const intl = useIntl();

  if (!result.hasData) {
    const erroredPlatforms = result.perPlatform.filter(
      (p) => p.status === "error",
    );
    const allPlatformsErrored =
      erroredPlatforms.length === result.perPlatform.length &&
      result.perPlatform.length > 0;

    if (allPlatformsErrored) {
      return (
        <Alert tone="warning">
          <FormattedMessage
            id="aiBrandLookup.results.allPlatformsUnavailable"
            values={{ target: <strong>{result.resolvedTarget}</strong> }}
          />
        </Alert>
      );
    }
    return (
      <Empty
        bordered
        role="status"
        icon={<SearchX />}
        title={
          <FormattedMessage
            id="aiBrandLookup.results.noMentionsFound"
            values={{ target: <strong>{result.resolvedTarget}</strong> }}
          />
        }
        description={
          erroredPlatforms.length > 0 ? (
            <FormattedMessage
              id="aiBrandLookup.results.platformsUnavailableNote"
              values={{
                platforms: intl.formatList(
                  erroredPlatforms.map((p) => formatPlatformLabel(p.platform)),
                ),
                count: erroredPlatforms.length,
              }}
            />
          ) : null
        }
      />
    );
  }

  const sov = result.shareOfVoice;
  const hasTrend = result.monthlyVolume.length > 0;

  return (
    <div className="space-y-6">
      <BrandHeader result={result} />
      <KeyNumbers result={result} />
      {hasTrend || sov ? (
        <div className={cn("grid gap-6", hasTrend && sov && "lg:grid-cols-2")}>
          {hasTrend ? (
            <Section
              title={
                <FormattedMessage id="aiBrandLookup.results.mentionTrend.title" />
              }
            >
              <BrandLookupMentionTrendCard result={result} />
            </Section>
          ) : null}
          {sov ? <BrandLookupShareOfVoice shareOfVoice={sov} /> : null}
        </div>
      ) : null}
      <CitationTabsCard result={result} projectId={projectId} />
    </div>
  );
}

function BrandHeader({ result }: { result: BrandLookupResult }) {
  const intl = useIntl();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 className="text-lg font-semibold tracking-tight break-all">
        {result.resolvedTarget}
      </h2>
      <Badge>
        <FormattedMessage
          id={TARGET_TYPE_LABEL_ID[result.detectedTargetType]}
        />
      </Badge>
      <p className="text-[13px] text-muted-foreground sm:ml-auto">
        <FormattedMessage
          id="aiBrandLookup.results.updated"
          values={{ relative: formatRelativeUpdated(intl, result.fetchedAt) }}
        />
      </p>
    </div>
  );
}

/** The two totals, each split by where the answers come from. */
function KeyNumbers({ result }: { result: BrandLookupResult }) {
  return (
    <Section flush>
      <div className="grid divide-border max-sm:divide-y sm:grid-cols-2 sm:divide-x">
        <KeyNumber
          labelId="aiBrandLookup.results.stat.mentions.label"
          tooltipId="aiBrandLookup.results.stat.mentions.tooltip"
          value={result.totalMentions}
          perPlatform={result.perPlatform}
          metric="mentions"
        />
        <KeyNumber
          labelId="aiBrandLookup.results.stat.aiSearchVolume.label"
          tooltipId="aiBrandLookup.results.stat.aiSearchVolume.tooltip"
          value={result.totalAiSearchVolume}
          perPlatform={result.perPlatform}
          metric="aiSearchVolume"
        />
      </div>
    </Section>
  );
}

function KeyNumber({
  labelId,
  tooltipId,
  value,
  perPlatform,
  metric,
}: {
  labelId: MessageId;
  tooltipId: MessageId;
  value: number | null;
  perPlatform: PlatformRow[];
  metric: MetricKey;
}) {
  const intl = useIntl();
  return (
    <div className="px-5 py-4">
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <FormattedMessage id={labelId} />
        <InfoTip text={intl.formatMessage({ id: tooltipId })} />
      </p>
      <p className="mt-1 text-[1.625rem] leading-tight font-semibold tracking-tight tabular-nums">
        {value == null ? "—" : intl.formatNumber(value)}
      </p>
      <ul className="mt-3 space-y-1.5">
        {perPlatform.map((row) => (
          <PlatformStatRow key={row.platform} row={row} metric={metric} />
        ))}
      </ul>
    </div>
  );
}

function PlatformStatRow({
  row,
  metric,
}: {
  row: PlatformRow;
  metric: MetricKey;
}) {
  const intl = useIntl();
  const value = row.status === "error" ? null : row[metric];

  return (
    <li className="flex items-center justify-between gap-3 text-[13px]">
      <span className="inline-flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className={cn(
            "size-2 flex-none rounded-full",
            PLATFORM_DOT_CLASS[row.platform],
          )}
        />
        {formatPlatformLabel(row.platform)}
        {row.platform === "chat_gpt" ? (
          <InfoTip
            text={intl.formatMessage({
              id: "aiBrandLookup.results.chatGptCountryTooltip",
            })}
          />
        ) : null}
        {row.status === "error" ? (
          <Badge size="sm" tone="warning">
            <FormattedMessage id="aiBrandLookup.results.platformUnavailable" />
          </Badge>
        ) : null}
      </span>
      <span className="font-medium tabular-nums">
        {value == null ? "—" : intl.formatNumber(value)}
      </span>
    </li>
  );
}

/**
 * "Updated {relative}"'s value, through IntlShape end to end: native
 * `Intl.RelativeTimeFormat` (via `formatRelativeTime`) for the common case,
 * a message id for the one input it can't format — an unparseable date.
 * Exported so BrandLookupResults.test.ts can assert every threshold branch
 * directly instead of racing `Date.now()` through a full render.
 */
export function formatRelativeUpdated(intl: IntlShape, iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return intl.formatMessage({ id: "aiBrandLookup.results.updatedFallback" });
  }

  const diffMin = Math.floor((Date.now() - date.getTime()) / 60_000);
  const relativeOpts = { numeric: "auto" } as const;
  if (diffMin < 1) return intl.formatRelativeTime(0, "second", relativeOpts);
  if (diffMin < 60) {
    return intl.formatRelativeTime(-diffMin, "minute", relativeOpts);
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24)
    return intl.formatRelativeTime(-diffHr, "hour", relativeOpts);
  const diffDay = Math.floor(diffHr / 24);
  return intl.formatRelativeTime(-diffDay, "day", relativeOpts);
}
