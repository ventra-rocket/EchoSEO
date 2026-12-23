import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import { toRegistrableDomain } from "@/client/features/link-index/domainInput";
import { FreeDomainResults } from "@/client/features/link-index/FreeDomainResults";
import {
  LinkIndexError,
  LinkIndexHint,
  LinkIndexLoading,
} from "@/client/features/link-index/LinkIndexStates";
import { LinkViewTabs } from "@/client/features/link-index/LinkViewTabs";
import { getDomainComparison } from "@/serverFunctions/linkIndex";
import { MAX_COMPARED_DOMAINS } from "@/shared/link-profile";

const splitDomains = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

export function FreeDomainPage({
  projectId,
  domain,
  competitors,
}: {
  projectId: string;
  /** From the URL; `competitors` is comma separated. */
  domain: string;
  competitors: string;
}) {
  const navigate = useNavigate({ from: "/p/$projectId/domain" });

  return (
    <div className="px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">
              <FormattedMessage id="nav.domainOverview" />
            </h1>
            <p className="text-sm text-base-content/70">
              <FormattedMessage id="linkIndex.domain.subtitle" />
            </p>
          </div>
          <LinkViewTabs page="domain" projectId={projectId} active="free" />
        </div>
        {/* Remounted per search, so the form always shows what was searched. */}
        <CompareForm
          key={`${domain}|${competitors}`}
          initial={[domain, ...splitDomains(competitors)]
            .filter(Boolean)
            .join(", ")}
          onSearch={([first, ...others]) =>
            void navigate({
              search: {
                linkView: "free",
                domain: first,
                vs: others.join(",") || undefined,
              },
            })
          }
        />
        {domain ? (
          <DomainContent
            projectId={projectId}
            domains={[domain, ...splitDomains(competitors)].slice(
              0,
              MAX_COMPARED_DOMAINS,
            )}
          />
        ) : (
          <LinkIndexHint>
            <FormattedMessage id="linkIndex.domain.empty" />
          </LinkIndexHint>
        )}
      </div>
    </div>
  );
}

function CompareForm({
  initial,
  onSearch,
}: {
  initial: string;
  onSearch: (domains: string[]) => void;
}) {
  const intl = useIntl();
  const [draft, setDraft] = useState(initial);
  const [problem, setProblem] = useState<"invalid" | "tooMany" | null>(null);
  const label = intl.formatMessage(
    { id: "linkIndex.form.domains" },
    { max: MAX_COMPARED_DOMAINS },
  );

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const entries = splitDomains(draft);
        const domains = entries.flatMap(
          (entry) => toRegistrableDomain(entry) ?? [],
        );
        if (domains.length < entries.length) setProblem("invalid");
        else if (domains.length > MAX_COMPARED_DOMAINS) setProblem("tooMany");
        else onSearch(domains);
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
          placeholder={label}
          aria-label={label}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          className="btn btn-primary"
          disabled={splitDomains(draft).length === 0}
        >
          <FormattedMessage id="linkIndex.domain.submit" />
        </button>
      </div>
      {problem ? (
        <p role="alert" className="text-sm text-error">
          <FormattedMessage
            id={`linkIndex.form.${problem}`}
            values={{ max: MAX_COMPARED_DOMAINS }}
          />
        </p>
      ) : null}
    </form>
  );
}

function DomainContent({
  projectId,
  domains,
}: {
  projectId: string;
  domains: string[];
}) {
  const comparisonQuery = useQuery({
    queryKey: ["domainComparison", projectId, domains],
    queryFn: () => getDomainComparison({ data: { projectId, domains } }),
    staleTime: 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (comparisonQuery.isPending) return <LinkIndexLoading />;
  if (comparisonQuery.isError) {
    return (
      <LinkIndexError
        error={comparisonQuery.error}
        onRetry={() => void comparisonQuery.refetch()}
      />
    );
  }
  return (
    <FreeDomainResults
      projectId={projectId}
      comparison={comparisonQuery.data}
    />
  );
}
