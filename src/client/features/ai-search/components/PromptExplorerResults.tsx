import type { ReactNode } from "react";
import { Check, Globe, X } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { partition } from "remeda";
import { Section } from "@/client/components/Page";
import { AiSourceLabel } from "@/client/features/ai-search/components/AiSources";
import { EngineName } from "@/client/features/ai-search/components/EngineName";
import { MarkdownAnswer } from "@/client/features/ai-search/components/MarkdownAnswer";
import { SourceList } from "@/client/features/ai-search/components/SourceList";
import { Badge } from "@/client/ui/badge";
import type {
  PromptExplorerModelResult,
  PromptExplorerResult,
} from "@/types/schemas/ai-search";

type AnsweredResult = Extract<PromptExplorerModelResult, { status: "success" }>;

export function PromptExplorerResults({
  result,
}: {
  result: PromptExplorerResult;
}) {
  // Answers first: an engine without one is a short card, and next to a long
  // answer it leaves a hole in the grid.
  const [answered, unanswered] = partition(
    result.results,
    (item) => item.status === "success" && item.shown,
  );
  return (
    <div className="space-y-4">
      <div>
        <h2 className="max-w-4xl text-lg font-semibold tracking-tight text-pretty break-words">
          {result.prompt}
        </h2>
        <BrandSummary result={result} />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {[...answered, ...unanswered].map((modelResult) =>
          modelResult.status === "error" ? (
            <Section
              key={modelResult.model}
              flush
              title={<EngineName engine={modelResult.model} />}
              actions={
                <Badge tone="danger" dot>
                  <FormattedMessage id="aiPromptExplorer.results.errorBadge" />
                </Badge>
              }
            >
              <p className="p-5 text-sm text-muted-foreground">
                <FormattedMessage
                  id={`aiPromptExplorer.results.error.${modelResult.errorCode}`}
                />
              </p>
            </Section>
          ) : (
            <AnswerCard
              key={modelResult.model}
              answer={modelResult}
              highlightBrand={result.highlightBrand}
            />
          ),
        )}
      </div>
    </div>
  );
}

/** The one-line result of the comparison: how many answers name the brand. */
function BrandSummary({ result }: { result: PromptExplorerResult }) {
  if (!result.highlightBrand) return null;
  const checked = result.results.flatMap((item) =>
    item.status === "success" && item.shown && item.brandMentioned !== null
      ? [item.brandMentioned]
      : [],
  );
  if (checked.length === 0) return null;
  return (
    <p className="mt-1 text-sm text-muted-foreground">
      <FormattedMessage
        id="aiPromptExplorer.results.brandSummary"
        values={{
          brand: result.highlightBrand,
          count: checked.filter(Boolean).length,
          total: checked.length,
        }}
      />
    </p>
  );
}

function AnswerCard({
  answer,
  highlightBrand,
}: {
  answer: AnsweredResult;
  highlightBrand: string | null;
}) {
  return (
    <Section
      flush
      title={
        <span className="flex flex-wrap items-baseline gap-x-2.5">
          <EngineName engine={answer.model} />
          {answer.modelName ? (
            <code className="font-mono text-xs font-normal tracking-normal text-muted-foreground">
              {answer.modelName}
            </code>
          ) : null}
        </span>
      }
      actions={
        <BrandMentionBadge
          mentioned={answer.brandMentioned}
          highlightBrand={highlightBrand}
        />
      }
    >
      <div className="divide-y divide-border">
        <div className="p-5">
          {answer.shown ? (
            <MarkdownAnswer text={answer.text} />
          ) : (
            <p className="text-sm text-muted-foreground">
              <FormattedMessage id="aiPromptExplorer.results.notShown" />
            </p>
          )}
        </div>

        {answer.citations.length > 0 ? (
          <div className="px-5 py-4">
            <SourceList
              heading={
                <FormattedMessage
                  id="aiPromptExplorer.results.citedSourcesHeading"
                  values={{ count: answer.citations.length }}
                />
              }
              sources={answer.citations.map((citation) => ({
                url: citation.url,
                title: citation.title,
                domain: citation.domain,
                badge: citation.matchedBrand ? highlightBrand : null,
              }))}
            />
          </div>
        ) : null}

        {answer.fanOutQueries.length > 0 ? (
          <div className="px-5 py-4">
            <p className="mb-2 text-[13px] font-medium">
              <FormattedMessage id="aiPromptExplorer.results.relatedQueriesHeading" />
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {answer.fanOutQueries.map((query, index) => (
                <li
                  key={`${query}-${index}`}
                  className="rounded-lg bg-muted px-2 py-1 text-[13px] break-words text-muted-foreground"
                >
                  {query}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <AnswerMeta>
          <AiSourceLabel source={answer.source} />
          {answer.webSearch ? (
            <span className="inline-flex items-center gap-1.5">
              <Globe aria-hidden className="size-3.5" />
              <FormattedMessage id="aiPromptExplorer.results.webSearchBadge" />
            </span>
          ) : null}
          {answer.outputTokens != null ? (
            <span className="tabular-nums">
              <FormattedMessage
                id="aiPromptExplorer.results.tokensCount"
                values={{ count: answer.outputTokens }}
              />
            </span>
          ) : null}
        </AnswerMeta>
      </div>
    </Section>
  );
}

function AnswerMeta({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-muted/30 px-5 py-2.5 text-xs text-muted-foreground">
      {children}
    </div>
  );
}

function BrandMentionBadge({
  mentioned,
  highlightBrand,
}: {
  mentioned: boolean | null;
  highlightBrand: string | null;
}) {
  if (mentioned == null || !highlightBrand) return null;
  return mentioned ? (
    <Badge tone="success" icon={<Check strokeWidth={2.5} />}>
      {highlightBrand}
    </Badge>
  ) : (
    <Badge icon={<X strokeWidth={2.5} />}>
      <FormattedMessage
        id="aiPromptExplorer.results.brandNotMentioned"
        values={{ brand: highlightBrand }}
      />
    </Badge>
  );
}
