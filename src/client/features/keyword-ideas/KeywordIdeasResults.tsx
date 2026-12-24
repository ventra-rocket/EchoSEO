import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { KeywordIdeasTable } from "@/client/features/keyword-ideas/KeywordIdeasTable";
import { buildCsv, downloadCsv } from "@/client/lib/csv";
import { captureClientEvent } from "@/client/lib/posthog";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { cn, focusRing } from "@/client/ui/lib/utils";
import {
  commonPhrases,
  containsPhrase,
  type IdeaGroup,
  type KeywordIdea,
  type KeywordIdeasResult,
} from "@/shared/keyword-ideas";

type IdeaFilter = "all" | "site" | Exclude<IdeaGroup, "other">;

const FILTERS: IdeaFilter[] = [
  "all",
  "question",
  "comparison",
  "buying",
  "site",
];
const MAX_PHRASES = 14;

function matchesFilter(idea: KeywordIdea, filter: IdeaFilter): boolean {
  if (filter === "all") return true;
  if (filter === "site") return idea.site !== null;
  return idea.group === filter;
}

function exportIdeas(seed: string, ideas: KeywordIdea[]) {
  downloadCsv(
    `keyword-ideas-${seed.replace(/\s+/g, "-")}.csv`,
    buildCsv(
      ["Keyword", "Group", "Impressions", "Clicks", "Average position"],
      ideas.map((idea) => [
        idea.keyword,
        idea.group,
        idea.site?.impressions ?? "",
        idea.site?.clicks ?? "",
        idea.site?.position ?? "",
      ]),
    ),
  );
  captureClientEvent("data:export", {
    source_feature: "keyword_ideas",
    result_count: ideas.length,
  });
}

export function KeywordIdeasResults({
  projectId,
  result,
  market,
  letters,
  isLoadingLetters,
  onLoadLetters,
  onExplore,
}: {
  projectId: string;
  result: KeywordIdeasResult;
  market: { locationCode: number; languageCode: string };
  /** The A-Z lookups were asked for. */
  letters: boolean;
  isLoadingLetters: boolean;
  onLoadLetters: () => void;
  onExplore: (keyword: string) => void;
}) {
  const [filter, setFilter] = useState<IdeaFilter>("all");
  const [phrase, setPhrase] = useState<string | null>(null);
  const { ideas, seed } = result;
  const hasSiteData = result.siteData.state === "ready";

  const phrases = useMemo(
    () =>
      commonPhrases(
        ideas.map((idea) => idea.keyword),
        seed,
        MAX_PHRASES,
      ),
    [ideas, seed],
  );
  const visible = useMemo(
    () =>
      ideas.filter(
        (idea) =>
          matchesFilter(idea, filter) &&
          (phrase === null || containsPhrase(idea.keyword, phrase)),
      ),
    [filter, ideas, phrase],
  );

  return (
    <>
      {result.partial ? (
        <Alert tone="warning">
          <FormattedMessage id="keywordIdeas.partial" />
        </Alert>
      ) : null}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <GroupPicker
          ideas={ideas}
          filters={FILTERS.filter((option) => option !== "site" || hasSiteData)}
          selected={filter}
          onSelect={setFilter}
        />
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          {phrases.length > 0 ? (
            <PhraseFilter
              phrases={phrases}
              selected={phrase}
              onSelect={setPhrase}
            />
          ) : null}
          <div className="flex shrink-0 flex-wrap gap-2 lg:ml-auto">
            {!letters || isLoadingLetters ? (
              <Button
                variant="secondary"
                size="sm"
                loading={isLoadingLetters}
                onClick={onLoadLetters}
              >
                <FormattedMessage id="keywordIdeas.loadLetters" />
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              icon={<Download />}
              disabled={visible.length === 0}
              onClick={() => exportIdeas(seed, visible)}
            >
              <FormattedMessage id="keywordIdeas.export" />
            </Button>
          </div>
        </div>
        <KeywordIdeasTable
          projectId={projectId}
          seed={seed}
          ideas={visible}
          market={market}
          showSiteData={hasSiteData}
          onExplore={onExplore}
        />
      </section>
      <SiteDataNote projectId={projectId} siteData={result.siteData} />
    </>
  );
}

/** How many ideas there are of each kind; picking one filters the table. */
function GroupPicker({
  ideas,
  filters,
  selected,
  onSelect,
}: {
  ideas: KeywordIdea[];
  filters: IdeaFilter[];
  selected: IdeaFilter;
  onSelect: (filter: IdeaFilter) => void;
}) {
  const intl = useIntl();
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px border-b border-border bg-border",
        filters.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4",
      )}
    >
      {filters.map((option, index) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === selected}
          onClick={() => onSelect(option)}
          className={cn(
            "relative cursor-pointer bg-card px-5 py-3.5 text-left outline-none transition-colors hover:bg-[color-mix(in_srgb,var(--color-muted)_60%,var(--color-card))] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
            "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary after:opacity-0 after:transition-opacity aria-pressed:after:opacity-100",
            // The last of an odd number fills its row on phones.
            filters.length % 2 === 1 &&
              index === filters.length - 1 &&
              "col-span-2 lg:col-span-1",
          )}
        >
          <span className="block truncate text-[13px] text-muted-foreground">
            <FormattedMessage id={`keywordIdeas.filter.${option}`} />
          </span>
          <span className="mt-1 block text-[1.5rem] leading-tight font-semibold tracking-tight tabular-nums">
            {intl.formatNumber(
              ideas.filter((idea) => matchesFilter(idea, option)).length,
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

function PhraseFilter({
  phrases,
  selected,
  onSelect,
}: {
  phrases: Array<{ phrase: string; count: number }>;
  selected: string | null;
  onSelect: (phrase: string | null) => void;
}) {
  const intl = useIntl();
  return (
    <div
      role="group"
      aria-label={intl.formatMessage({ id: "keywordIdeas.phrases" })}
      // One scrolling row on phones, so the table stays close.
      className="flex min-w-0 items-center gap-1.5 max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:py-0.5 sm:flex-wrap"
    >
      <span className="mr-1 shrink-0 text-[13px] text-muted-foreground">
        <FormattedMessage id="keywordIdeas.phrases" />
      </span>
      {phrases.map(({ phrase, count }) => (
        <button
          key={phrase}
          type="button"
          aria-pressed={phrase === selected}
          className={cn(
            "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-colors",
            focusRing,
            phrase === selected
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border hover:bg-muted",
          )}
          onClick={() => onSelect(phrase === selected ? null : phrase)}
        >
          {phrase}
          <span
            className={cn(
              "font-normal tabular-nums",
              phrase !== selected && "text-muted-foreground",
            )}
          >
            {intl.formatNumber(count)}
          </span>
        </button>
      ))}
    </div>
  );
}

function SiteDataNote({
  projectId,
  siteData,
}: {
  projectId: string;
  siteData: KeywordIdeasResult["siteData"];
}) {
  const intl = useIntl();
  // Calendar days, not instants: pinned to UTC so the shown day never shifts.
  const day = (value: string) =>
    intl.formatDate(value, { dateStyle: "medium", timeZone: "UTC" });
  return (
    <p className="max-w-3xl text-[13px] text-pretty text-muted-foreground">
      {siteData.state === "ready" ? (
        <FormattedMessage
          id="keywordIdeas.site.ready"
          values={{
            property: siteData.property,
            from: day(siteData.from),
            to: day(siteData.to),
          }}
        />
      ) : siteData.state === "unavailable" ? (
        <FormattedMessage id="keywordIdeas.site.unavailable" />
      ) : (
        <FormattedMessage
          id="keywordIdeas.site.notConnected"
          values={{
            connect: (chunks) => (
              <Link
                to="/p/$projectId/search-performance"
                params={{ projectId }}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                {chunks}
              </Link>
            ),
          }}
        />
      )}
    </p>
  );
}
