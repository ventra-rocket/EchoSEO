import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import { toRegistrableDomain } from "@/client/features/link-index/domainInput";
import { FreeBacklinksResults } from "@/client/features/link-index/FreeBacklinksResults";
import {
  LinkIndexError,
  LinkIndexHint,
  LinkIndexLoading,
} from "@/client/features/link-index/LinkIndexStates";
import { LinkViewTabs } from "@/client/features/link-index/LinkViewTabs";
import { getFreeBacklinks } from "@/serverFunctions/linkIndex";

export function FreeBacklinksPage({
  projectId,
  domain,
  competitor,
}: {
  projectId: string;
  /** Both from the URL; empty before the first search. */
  domain: string;
  competitor: string;
}) {
  const navigate = useNavigate({ from: "/p/$projectId/backlinks" });
  const search = (target: string, versus: string) =>
    void navigate({
      search: { linkView: "free", target, vs: versus || undefined },
    });

  return (
    <div className="px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">
              <FormattedMessage id="nav.backlinks" />
            </h1>
            <p className="text-sm text-base-content/70">
              <FormattedMessage id="linkIndex.backlinks.subtitle" />
            </p>
          </div>
          <LinkViewTabs page="backlinks" projectId={projectId} active="free" />
        </div>
        {/* Remounted per search, so the form always shows what was searched. */}
        <BacklinksForm
          key={`${domain}|${competitor}`}
          domain={domain}
          competitor={competitor}
          onSearch={search}
        />
        {domain ? (
          <BacklinksContent
            key={`${domain}|${competitor}|results`}
            projectId={projectId}
            domain={domain}
            competitor={competitor}
            onLookup={(next) => search(next, "")}
          />
        ) : (
          <LinkIndexHint>
            <FormattedMessage id="linkIndex.backlinks.empty" />
          </LinkIndexHint>
        )}
      </div>
    </div>
  );
}

function BacklinksForm({
  domain,
  competitor,
  onSearch,
}: {
  domain: string;
  competitor: string;
  onSearch: (domain: string, competitor: string) => void;
}) {
  const intl = useIntl();
  const [draft, setDraft] = useState(domain);
  const [draftCompetitor, setDraftCompetitor] = useState(competitor);
  const [invalid, setInvalid] = useState(false);
  const domainLabel = intl.formatMessage({ id: "linkIndex.form.domain" });
  const competitorLabel = intl.formatMessage({
    id: "linkIndex.form.competitor",
  });

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const target = toRegistrableDomain(draft);
        const versus = draftCompetitor.trim()
          ? toRegistrableDomain(draftCompetitor)
          : "";
        if (target === null || versus === null) {
          setInvalid(true);
          return;
        }
        onSearch(target, versus);
      }}
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          className="input input-bordered w-full sm:flex-1"
          value={draft}
          placeholder={domainLabel}
          aria-label={domainLabel}
          onChange={(event) => setDraft(event.target.value)}
        />
        <input
          type="text"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          className="input input-bordered w-full sm:flex-1"
          value={draftCompetitor}
          placeholder={competitorLabel}
          aria-label={competitorLabel}
          onChange={(event) => setDraftCompetitor(event.target.value)}
        />
        <button className="btn btn-primary" disabled={!draft.trim()}>
          <FormattedMessage id="linkIndex.backlinks.submit" />
        </button>
      </div>
      {invalid ? (
        <p role="alert" className="text-sm text-error">
          <FormattedMessage id="linkIndex.form.invalid" />
        </p>
      ) : null}
    </form>
  );
}

function BacklinksContent({
  projectId,
  domain,
  competitor,
  onLookup,
}: {
  projectId: string;
  domain: string;
  competitor: string;
  onLookup: (domain: string) => void;
}) {
  const reportQuery = useQuery({
    queryKey: ["freeBacklinks", projectId, domain, competitor],
    queryFn: () =>
      getFreeBacklinks({
        data: { projectId, domain, competitor: competitor || undefined },
      }),
    staleTime: 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (reportQuery.isPending) return <LinkIndexLoading />;
  if (reportQuery.isError) {
    return (
      <LinkIndexError
        error={reportQuery.error}
        onRetry={() => void reportQuery.refetch()}
      />
    );
  }
  return <FreeBacklinksResults report={reportQuery.data} onLookup={onLookup} />;
}
