import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Loader2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { KeywordIdeasTable } from "@/client/features/keyword-ideas/KeywordIdeasTable";
import { buildCsv, downloadCsv } from "@/client/lib/csv";
import { captureClientEvent } from "@/client/lib/posthog";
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
    <div className="flex flex-col gap-4">
      {result.partial ? (
        <p role="status" className="alert alert-warning text-sm">
          <FormattedMessage id="keywordIdeas.partial" />
        </p>
      ) : null}
      <SiteDataNote projectId={projectId} siteData={result.siteData} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="tabs tabs-box w-fit">
          {FILTERS.filter((option) => option !== "site" || hasSiteData).map(
            (option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === filter}
                className={`tab ${option === filter ? "tab-active" : ""}`}
                onClick={() => setFilter(option)}
              >
                <FormattedMessage
                  id={`keywordIdeas.filter.${option}`}
                  values={{
                    count: ideas.filter((idea) => matchesFilter(idea, option))
                      .length,
                  }}
                />
              </button>
            ),
          )}
        </div>
        <div className="ml-auto flex gap-2">
          {!letters || isLoadingLetters ? (
            <button
              type="button"
              className="btn btn-sm"
              disabled={isLoadingLetters}
              onClick={onLoadLetters}
            >
              {isLoadingLetters ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : null}
              <FormattedMessage id="keywordIdeas.loadLetters" />
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-sm"
            disabled={visible.length === 0}
            onClick={() => exportIdeas(seed, visible)}
          >
            <Download className="size-3.5" />
            <FormattedMessage id="keywordIdeas.export" />
          </button>
        </div>
      </div>

      {phrases.length > 0 ? (
        <PhraseFilter
          phrases={phrases}
          selected={phrase}
          onSelect={setPhrase}
        />
      ) : null}

      <KeywordIdeasTable
        projectId={projectId}
        ideas={visible}
        market={market}
        showSiteData={hasSiteData}
        onExplore={onExplore}
      />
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
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="mr-1 text-xs text-base-content/60">
        <FormattedMessage id="keywordIdeas.phrases" />
      </span>
      {phrases.map(({ phrase, count }) => (
        <button
          key={phrase}
          type="button"
          aria-pressed={phrase === selected}
          className={`btn btn-xs ${phrase === selected ? "btn-primary" : ""}`}
          onClick={() => onSelect(phrase === selected ? null : phrase)}
        >
          {phrase}
          <span className="opacity-60">{intl.formatNumber(count)}</span>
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
    <p className="text-sm text-base-content/70">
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
                className="link link-primary"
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
