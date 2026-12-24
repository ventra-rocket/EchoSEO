import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Globe, Link2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page } from "@/client/components/Page";
import { toRegistrableDomain } from "@/client/features/link-index/domainInput";
import { FreeBacklinksResults } from "@/client/features/link-index/FreeBacklinksResults";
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
  const intl = useIntl();
  const navigate = useNavigate({ from: "/p/$projectId/backlinks" });
  const search = (target: string, versus: string) =>
    void navigate({
      search: { linkView: "free", target, vs: versus || undefined },
    });

  return (
    <Page
      title={intl.formatMessage({ id: "nav.backlinks" })}
      description={intl.formatMessage({ id: "linkIndex.backlinks.subtitle" })}
      actions={
        <LinkViewTabs page="backlinks" projectId={projectId} active="free" />
      }
    >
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
        <Empty
          bordered
          size="lg"
          icon={<Link2 />}
          title={intl.formatMessage({ id: "linkIndex.backlinks.emptyTitle" })}
          description={intl.formatMessage({ id: "linkIndex.backlinks.empty" })}
        />
      )}
    </Page>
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
  const [invalid, setInvalid] = useState<"domain" | "competitor" | null>(null);

  return (
    <LinkIndexForm
      submitId="linkIndex.backlinks.submit"
      disabled={!draft.trim()}
      problem={
        invalid ? <FormattedMessage id="linkIndex.form.invalid" /> : null
      }
      onSubmit={() => {
        const target = toRegistrableDomain(draft);
        const versus = draftCompetitor.trim()
          ? toRegistrableDomain(draftCompetitor)
          : "";
        if (target === null) setInvalid("domain");
        else if (versus === null) setInvalid("competitor");
        else onSearch(target, versus);
      }}
    >
      <DomainField
        id="backlinks-domain"
        icon={<Globe />}
        label={intl.formatMessage({ id: "linkIndex.form.domain" })}
        placeholder={intl.formatMessage({ id: "linkIndex.form.domainExample" })}
        invalid={invalid === "domain"}
        value={draft}
        onChange={setDraft}
      />
      <DomainField
        id="backlinks-competitor"
        icon={<Globe />}
        optional
        label={intl.formatMessage({ id: "linkIndex.form.competitor" })}
        placeholder={intl.formatMessage({
          id: "linkIndex.form.competitorExample",
        })}
        invalid={invalid === "competitor"}
        value={draftCompetitor}
        onChange={setDraftCompetitor}
      />
    </LinkIndexForm>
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
  if (reportQuery.isPending) return <LinkIndexLoading stats={4} />;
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
