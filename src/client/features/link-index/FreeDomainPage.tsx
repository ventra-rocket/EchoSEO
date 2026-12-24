import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Globe, Scale } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page } from "@/client/components/Page";
import { toRegistrableDomain } from "@/client/features/link-index/domainInput";
import { FreeDomainResults } from "@/client/features/link-index/FreeDomainResults";
import {
  DomainField,
  LinkIndexForm,
} from "@/client/features/link-index/LinkIndexForm";
import {
  LinkIndexError,
  LinkIndexLoading,
} from "@/client/features/link-index/LinkIndexStates";
import { LinkViewTabs } from "@/client/features/link-index/LinkViewTabs";
import { Empty } from "@/client/ui/empty";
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
  const intl = useIntl();
  const navigate = useNavigate({ from: "/p/$projectId/domain" });

  return (
    <Page
      title={intl.formatMessage({ id: "nav.domainOverview" })}
      description={intl.formatMessage({ id: "linkIndex.domain.subtitle" })}
      actions={
        <LinkViewTabs page="domain" projectId={projectId} active="free" />
      }
    >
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
        <Empty
          bordered
          size="lg"
          icon={<Scale />}
          title={intl.formatMessage({ id: "linkIndex.domain.emptyTitle" })}
          description={intl.formatMessage({ id: "linkIndex.domain.empty" })}
        />
      )}
    </Page>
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

  return (
    <LinkIndexForm
      submitId="linkIndex.domain.submit"
      disabled={splitDomains(draft).length === 0}
      problem={
        problem ? (
          <FormattedMessage
            id={`linkIndex.form.${problem}`}
            values={{ max: MAX_COMPARED_DOMAINS }}
          />
        ) : null
      }
      onSubmit={() => {
        const entries = splitDomains(draft);
        const domains = entries.flatMap(
          (entry) => toRegistrableDomain(entry) ?? [],
        );
        if (domains.length < entries.length) setProblem("invalid");
        else if (domains.length > MAX_COMPARED_DOMAINS) setProblem("tooMany");
        else onSearch(domains);
      }}
    >
      <DomainField
        id="compare-domains"
        icon={<Globe />}
        label={intl.formatMessage(
          { id: "linkIndex.form.domains" },
          { max: MAX_COMPARED_DOMAINS },
        )}
        placeholder={intl.formatMessage({
          id: "linkIndex.form.domainsExample",
        })}
        invalid={problem !== null}
        value={draft}
        onChange={setDraft}
      />
    </LinkIndexForm>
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
  if (comparisonQuery.isPending) {
    return <LinkIndexLoading stats={domains.length === 1 ? 4 : 0} />;
  }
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
