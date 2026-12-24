import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { LocationSelect } from "@/client/components/LocationSelect";
import { Page } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { KeywordIdeasResults } from "@/client/features/keyword-ideas/KeywordIdeasResults";
import { KeywordIdeasStart } from "@/client/features/keyword-ideas/KeywordIdeasStart";
import { KeywordViewTabs } from "@/client/features/keyword-ideas/KeywordViewTabs";
import { usePreferredKeywordLocation } from "@/client/features/keywords/hooks/usePreferredKeywordLocation";
import {
  DEFAULT_LOCATION_CODE,
  getLanguageCode,
} from "@/client/features/keywords/locations";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Button } from "@/client/ui/button";
import { Input } from "@/client/ui/input";
import { Skeleton } from "@/client/ui/skeleton";
import { Spinner } from "@/client/ui/spinner";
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
    <Page
      title={<FormattedMessage id="keywordResearch.page.title" />}
      description={<FormattedMessage id="keywordIdeas.subtitle" />}
      actions={<KeywordViewTabs projectId={projectId} active="ideas" />}
    >
      {/* Remounted per search, so the form always shows what was searched. */}
      <SeedForm
        key={`${seed}:${locationCode}`}
        seed={seed}
        locationCode={locationCode}
        onSearch={search}
      />
      {seed ? (
        <IdeasContent
          key={`ideas:${seed}:${searchedLocation}`}
          projectId={projectId}
          seed={seed}
          locationCode={searchedLocation}
          onExplore={(keyword) => search(keyword, searchedLocation)}
        />
      ) : (
        <KeywordIdeasStart />
      )}
    </Page>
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
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3 shadow-xs sm:flex-row sm:p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const nextSeed = draft.trim();
        if (nextSeed) onSearch(nextSeed, location);
      }}
    >
      <Input
        type="search"
        size="lg"
        icon={<Search />}
        className="sm:flex-1"
        value={draft}
        maxLength={MAX_SEED_LENGTH}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={intl.formatMessage({ id: "keywordIdeas.placeholder" })}
        aria-label={intl.formatMessage({ id: "keywordIdeas.seedLabel" })}
      />
      <LocationSelect
        value={location}
        className="w-full sm:w-52 sm:shrink-0"
        onChange={(next) => {
          setChosenLocation(next);
          setPreferredLocationCode(next);
        }}
      />
      <Button type="submit" size="lg" disabled={!draft.trim()}>
        <FormattedMessage id="keywordIdeas.submit" />
      </Button>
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

  if (ideasQuery.isPending) return <IdeasLoadingState />;
  if (ideasQuery.isError) {
    return (
      <QueryErrorAlert
        message={getLocalizedErrorMessage(
          intl,
          ideasQuery.error,
          intl.formatMessage({ id: "keywordIdeas.error" }),
        )}
        onRetry={() => void ideasQuery.refetch()}
        isRetrying={ideasQuery.isFetching}
      />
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

function IdeasLoadingState() {
  return (
    <section
      aria-busy
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      <div className="grid grid-cols-2 gap-px border-b border-border bg-border lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="bg-card px-5 py-4">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="mt-3 h-6 w-12" />
          </div>
        ))}
      </div>
      <p
        role="status"
        className="flex items-center gap-2 border-b border-border px-5 py-3 text-[13px] text-muted-foreground"
      >
        <Spinner className="size-4" label="" />
        <FormattedMessage id="keywordIdeas.loading" />
      </p>
      <div className="divide-y divide-border">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-3.5">
            <Skeleton className="size-4" />
            <Skeleton
              className="h-4 max-w-[45%]"
              style={{ width: `${12 + ((index * 5) % 9)}rem` }}
            />
            <Skeleton className="ml-auto h-5 w-20" />
          </div>
        ))}
      </div>
    </section>
  );
}
