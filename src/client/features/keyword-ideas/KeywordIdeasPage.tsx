import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, Search } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { LocationSelect } from "@/client/components/LocationSelect";
import { KeywordIdeasResults } from "@/client/features/keyword-ideas/KeywordIdeasResults";
import { KeywordViewTabs } from "@/client/features/keyword-ideas/KeywordViewTabs";
import { usePreferredKeywordLocation } from "@/client/features/keywords/hooks/usePreferredKeywordLocation";
import {
  DEFAULT_LOCATION_CODE,
  getLanguageCode,
} from "@/client/features/keywords/locations";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { getKeywordIdeas } from "@/serverFunctions/keywordIdeas";

const VIETNAM_LOCATION_CODE = 2704;
const MAX_SEED_LENGTH = 100;

export function KeywordIdeasPage({
  projectId,
  seed,
  locationCode,
}: {
  projectId: string;
  /** From the URL; empty before the first search. */
  seed: string;
  locationCode: number | undefined;
}) {
  const navigate = useNavigate({ from: "/p/$projectId/keywords" });
  const search = (nextSeed: string, nextLocation: number) =>
    void navigate({
      search: { kwView: "ideas", q: nextSeed, loc: nextLocation },
    });
  const searchedLocation = locationCode ?? DEFAULT_LOCATION_CODE;

  return (
    <div className="px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">
              <FormattedMessage id="keywordResearch.page.title" />
            </h1>
            <p className="text-sm text-base-content/70">
              <FormattedMessage id="keywordIdeas.subtitle" />
            </p>
          </div>
          <KeywordViewTabs projectId={projectId} active="ideas" />
        </div>
        {/* Remounted per search, so the form always shows what was searched. */}
        <SeedForm
          key={`${seed}:${locationCode}`}
          seed={seed}
          locationCode={locationCode}
          onSearch={search}
        />
        {seed ? (
          <IdeasContent
            key={`${seed}:${searchedLocation}`}
            projectId={projectId}
            seed={seed}
            locationCode={searchedLocation}
            onExplore={(keyword) => search(keyword, searchedLocation)}
          />
        ) : (
          <p className="rounded-lg border border-dashed border-base-300 p-6 text-sm text-base-content/70">
            <FormattedMessage id="keywordIdeas.empty" />
          </p>
        )}
      </div>
    </div>
  );
}

function SeedForm({
  seed,
  locationCode,
  onSearch,
}: {
  seed: string;
  locationCode: number | undefined;
  onSearch: (seed: string, locationCode: number) => void;
}) {
  const intl = useIntl();
  const { preferredLocationCode, setPreferredLocationCode } =
    usePreferredKeywordLocation(
      intl.locale.startsWith("vi")
        ? VIETNAM_LOCATION_CODE
        : DEFAULT_LOCATION_CODE,
    );
  const [draft, setDraft] = useState(seed);
  const [chosenLocation, setChosenLocation] = useState(locationCode);
  const location = chosenLocation ?? preferredLocationCode;

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        const nextSeed = draft.trim();
        if (nextSeed) onSearch(nextSeed, location);
      }}
    >
      <label className="input input-bordered w-full sm:flex-1">
        <Search className="size-4 text-base-content/50" />
        <input
          type="search"
          value={draft}
          maxLength={MAX_SEED_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={intl.formatMessage({ id: "keywordIdeas.placeholder" })}
          aria-label={intl.formatMessage({ id: "keywordIdeas.seedLabel" })}
        />
      </label>
      <LocationSelect
        value={location}
        className="w-full sm:w-56"
        onChange={(next) => {
          setChosenLocation(next);
          setPreferredLocationCode(next);
        }}
      />
      <button className="btn btn-primary" disabled={!draft.trim()}>
        <FormattedMessage id="keywordIdeas.submit" />
      </button>
    </form>
  );
}

function IdeasContent({
  projectId,
  seed,
  locationCode,
  onExplore,
}: {
  projectId: string;
  seed: string;
  locationCode: number;
  onExplore: (keyword: string) => void;
}) {
  const intl = useIntl();
  const [letters, setLetters] = useState(false);
  const languageCode = getLanguageCode(locationCode);
  const ideasQuery = useQuery({
    queryKey: ["keywordIdeas", projectId, seed, locationCode, letters],
    queryFn: () =>
      getKeywordIdeas({
        data: { projectId, seed, locationCode, languageCode, letters },
      }),
    // Asking for A-Z keeps the first ideas on screen while more load.
    placeholderData: (previous) => previous,
    staleTime: 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (ideasQuery.isPending) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 p-6 text-sm text-base-content/70"
      >
        <Loader2 className="size-4 animate-spin" />
        <FormattedMessage id="keywordIdeas.loading" />
      </p>
    );
  }
  if (ideasQuery.isError) {
    return (
      <div role="alert" className="alert alert-error">
        <span className="text-sm">
          {getLocalizedErrorMessage(
            intl,
            ideasQuery.error,
            intl.formatMessage({ id: "keywordIdeas.error" }),
          )}
        </span>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void ideasQuery.refetch()}
        >
          <FormattedMessage id="common.action.retry" />
        </button>
      </div>
    );
  }
  return (
    <KeywordIdeasResults
      projectId={projectId}
      result={ideasQuery.data}
      market={{ locationCode, languageCode }}
      letters={letters}
      isLoadingLetters={ideasQuery.isPlaceholderData}
      onLoadLetters={() => setLetters(true)}
      onExplore={onExplore}
    />
  );
}
