import { useState } from "react";
import { Download, Gauge, History, Link2, SearchX, Trophy } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { StatStrip } from "@/client/components/StatStrip";
import { OutOfHundred } from "@/client/features/link-index/FreeDomainResults";
import { LinkingDomainsTable } from "@/client/features/link-index/LinkingDomainsTable";
import { LinkIndexSource } from "@/client/features/link-index/LinkIndexStates";
import { buildCsv, downloadCsv } from "@/client/lib/csv";
import { captureClientEvent } from "@/client/lib/posthog";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import { Tabs, TabsList, TabsTrigger } from "@/client/ui/tabs";
import type { BacklinkReport, LinkProfile } from "@/shared/link-profile";

type LinkingDomains = LinkProfile["referrers"];
type ListKey = "linking" | "gained" | "lost" | "gap";

const LISTS: ListKey[] = ["linking", "gained", "lost", "gap"];

function exportDomains(name: string, list: ListKey, domains: LinkingDomains) {
  downloadCsv(
    `${list}-domains-${name}.csv`,
    buildCsv(
      ["Domain", "Authority"],
      domains.map((entry) => [entry.domain, entry.authority]),
    ),
  );
  captureClientEvent("data:export", {
    source_feature: "free_backlinks",
    result_count: domains.length,
  });
}

/** The lists this report can honestly show. */
function availableLists(
  report: BacklinkReport,
): Partial<Record<ListKey, LinkingDomains>> {
  const { lookup, changes, competitor } = report;
  return {
    ...(lookup.state === "found" ? { linking: lookup.profile.referrers } : {}),
    ...(changes?.gained ? { gained: changes.gained } : {}),
    ...(changes?.lost ? { lost: changes.lost } : {}),
    ...(competitor?.gap && competitor.lookup.state === "found"
      ? { gap: competitor.gap }
      : {}),
  };
}

export function FreeBacklinksResults({
  report,
  onLookup,
}: {
  report: BacklinkReport;
  onLookup: (domain: string) => void;
}) {
  const intl = useIntl();
  const lists = availableLists(report);
  const shown = LISTS.filter((key) => lists[key] !== undefined);
  const [chosen, setChosen] = useState<ListKey>(lists.gap ? "gap" : "linking");
  const active = shown.includes(chosen) ? chosen : shown[0];
  const domains = active ? (lists[active] ?? []) : [];
  const { lookup } = report;
  const name = lookup.state === "found" ? lookup.profile.domain : lookup.domain;

  return (
    <>
      {lookup.state === "found" ? (
        <Summary report={report} profile={lookup.profile} />
      ) : (
        <Empty
          bordered
          icon={<SearchX />}
          title={intl.formatMessage(
            { id: "linkIndex.notFoundTitle" },
            { domain: lookup.domain },
          )}
          description={intl.formatMessage({ id: "linkIndex.notFoundBody" })}
        />
      )}
      <CompetitorProblem report={report} />

      {active ? (
        <Section flush>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
            <Tabs
              variant="pill"
              value={active}
              onValueChange={(next) => {
                const list = shown.find((key) => key === next);
                if (list) setChosen(list);
              }}
              className="min-w-0"
            >
              <TabsList
                aria-label={intl.formatMessage({ id: "nav.backlinks" })}
              >
                {shown.map((key) => (
                  <TabsTrigger
                    key={key}
                    value={key}
                    badge={intl.formatNumber(lists[key]?.length ?? 0)}
                  >
                    <FormattedMessage id={`linkIndex.list.${key}`} />
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Button
              variant="ghost"
              icon={<Download />}
              disabled={domains.length === 0}
              onClick={() => exportDomains(name, active, domains)}
            >
              <FormattedMessage id="linkIndex.export" />
            </Button>
          </div>
          <LinkingDomainsTable
            key={active}
            domains={domains}
            note={<ListNote report={report} list={active} />}
            onLookup={onLookup}
          />
        </Section>
      ) : null}
      <LinkIndexSource index={report.index} />
    </>
  );
}

function Summary({
  report,
  profile,
}: {
  report: BacklinkReport;
  profile: LinkProfile;
}) {
  const intl = useIntl();
  const { changes } = report;
  return (
    <StatStrip
      label={profile.domain}
      stats={[
        {
          icon: <Link2 className="shrink-0" />,
          label: intl.formatMessage({ id: "linkIndex.linkingDomains" }),
          value: intl.formatNumber(profile.linkingDomains),
        },
        {
          icon: <Gauge className="shrink-0" />,
          label: intl.formatMessage({ id: "linkIndex.authority" }),
          value: <OutOfHundred value={profile.authority} />,
        },
        {
          icon: <Trophy className="shrink-0" />,
          label: intl.formatMessage({ id: "linkIndex.rank" }),
          value: `#${intl.formatNumber(profile.rank)}`,
        },
        ...(changes
          ? [
              {
                icon: <History className="shrink-0" />,
                label: intl.formatMessage({ id: "linkIndex.previous" }),
                value: intl.formatNumber(changes.previousLinkingDomains),
              },
            ]
          : []),
      ]}
    />
  );
}

/** Says why a competitor was given but there is no gap list. */
function CompetitorProblem({
  report: { competitor },
}: {
  report: BacklinkReport;
}) {
  if (!competitor) return null;
  if (competitor.lookup.state === "not_found") {
    return (
      <Alert tone="warning">
        <FormattedMessage
          id="linkIndex.notFound"
          values={{ domain: competitor.lookup.domain }}
        />
      </Alert>
    );
  }
  return competitor.gap === null ? (
    <Alert>
      <FormattedMessage id="linkIndex.gapUnavailable" />
    </Alert>
  ) : null;
}

/** What to know before reading the open list. */
function ListNote({ report, list }: { report: BacklinkReport; list: ListKey }) {
  const { lookup, changes, competitor, index } = report;
  if (list === "gap") {
    return competitor?.lookup.state === "found" ? (
      <FormattedMessage
        id="linkIndex.gapNote"
        values={{
          competitor: competitor.lookup.profile.domain,
          count: competitor.lookup.profile.linkingDomains,
        }}
      />
    ) : null;
  }
  const isCapped =
    list === "linking" &&
    lookup.state === "found" &&
    lookup.profile.linkingDomains > index.maxReferrers;
  // Without the two change lists, the previous count above still needs it.
  const explainsChange = changes && (list !== "linking" || !changes.gained);
  return (
    <>
      {isCapped ? (
        <FormattedMessage
          id="linkIndex.capped"
          values={{ max: index.maxReferrers }}
        />
      ) : null}
      {isCapped && explainsChange ? " " : null}
      {explainsChange ? (
        <FormattedMessage
          id="linkIndex.changeNote"
          values={{ period: changes.previousPeriod }}
        />
      ) : null}
    </>
  );
}
