import { useState } from "react";
import { Download } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { StatCard } from "@/client/features/domain/components/StatCard";
import { LinkingDomainsTable } from "@/client/features/link-index/LinkingDomainsTable";
import {
  LinkIndexHint,
  LinkIndexSource,
} from "@/client/features/link-index/LinkIndexStates";
import { buildCsv, downloadCsv } from "@/client/lib/csv";
import { captureClientEvent } from "@/client/lib/posthog";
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
    <div className="flex flex-col gap-4">
      {lookup.state === "found" ? (
        <Summary report={report} profile={lookup.profile} />
      ) : (
        <LinkIndexHint>
          <FormattedMessage
            id="linkIndex.notFound"
            values={{ domain: lookup.domain }}
          />
        </LinkIndexHint>
      )}
      <Notes report={report} />

      {active ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="tabs tabs-box w-fit">
              {shown.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === active}
                  className={`tab ${key === active ? "tab-active" : ""}`}
                  onClick={() => setChosen(key)}
                >
                  <FormattedMessage
                    id={`linkIndex.list.${key}`}
                    values={{ count: lists[key]?.length ?? 0 }}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-sm ml-auto"
              disabled={domains.length === 0}
              onClick={() => exportDomains(name, active, domains)}
            >
              <Download className="size-3.5" />
              {intl.formatMessage({ id: "linkIndex.export" })}
            </button>
          </div>
          <LinkingDomainsTable
            key={active}
            domains={domains}
            onLookup={onLookup}
          />
        </>
      ) : null}
      <LinkIndexSource index={report.index} />
    </div>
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
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard
        labelId="linkIndex.linkingDomains"
        value={intl.formatNumber(profile.linkingDomains)}
      />
      <StatCard
        labelId="linkIndex.authority"
        value={`${intl.formatNumber(profile.authority)}/100`}
      />
      <StatCard
        labelId="linkIndex.rank"
        value={`#${intl.formatNumber(profile.rank)}`}
      />
      {changes ? (
        <StatCard
          labelId="linkIndex.change"
          value={intl.formatNumber(
            profile.linkingDomains - changes.previousLinkingDomains,
            { signDisplay: "exceptZero" },
          )}
        />
      ) : null}
    </div>
  );
}

function Notes({ report }: { report: BacklinkReport }) {
  const { lookup, changes, competitor, index } = report;
  const isCapped =
    lookup.state === "found" &&
    lookup.profile.linkingDomains > index.maxReferrers;
  return (
    <div className="flex flex-col gap-1 text-sm text-base-content/70">
      {isCapped ? (
        <p>
          <FormattedMessage
            id="linkIndex.capped"
            values={{ max: index.maxReferrers }}
          />
        </p>
      ) : null}
      {changes ? (
        <p>
          <FormattedMessage
            id="linkIndex.changeNote"
            values={{ period: changes.previousPeriod }}
          />
        </p>
      ) : null}
      {competitor?.lookup.state === "not_found" ? (
        <p>
          <FormattedMessage
            id="linkIndex.notFound"
            values={{ domain: competitor.lookup.domain }}
          />
        </p>
      ) : competitor && competitor.gap === null ? (
        <p>
          <FormattedMessage id="linkIndex.gapUnavailable" />
        </p>
      ) : competitor?.lookup.state === "found" ? (
        <p>
          <FormattedMessage
            id="linkIndex.gapNote"
            values={{
              competitor: competitor.lookup.profile.domain,
              count: competitor.lookup.profile.linkingDomains,
            }}
          />
        </p>
      ) : null}
    </div>
  );
}
