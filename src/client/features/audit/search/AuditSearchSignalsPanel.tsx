import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { StatBody, type Stat } from "@/client/components/StatStrip";
import { Badge } from "@/client/ui/badge";
import { Skeleton } from "@/client/ui/skeleton";
import { getAuditSearchSignals } from "@/serverFunctions/audit-search";
import type { AuditSearchSignals } from "@/server/features/audit/services/AuditSearchSignalsService";
import { FormattedMessage, type IntlShape, useIntl } from "react-intl";

/**
 * Search Console signals for this audit's target: organic traffic change and
 * pages that fell out of the top 10, period over period. Every figure is
 * first-party GSC data, labelled `GSC` with its window — a crawl cannot produce
 * any of it, so it is never presented as a crawl fact.
 *
 * The four states are distinct on purpose: not connected, a connected property
 * that does not cover this domain, connected-but-no-data, and real signals.
 */
export function AuditSearchSignalsPanel({
  auditId,
  projectId,
}: {
  auditId: string;
  projectId: string;
}) {
  const intl = useIntl();

  const query = useQuery({
    queryKey: ["audit-search-signals", projectId, auditId],
    queryFn: () => getAuditSearchSignals({ data: { projectId, auditId } }),
  });

  if (query.isLoading) return <Skeleton className="h-24 rounded-2xl" />;

  if (query.isError || !query.data) {
    return (
      <QueryErrorAlert
        message={intl.formatMessage({ id: "audit.search.signals.loadError" })}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
      />
    );
  }

  const signals = query.data;

  if (signals.state === "not_connected") {
    return (
      <p className="text-sm text-pretty text-muted-foreground">
        <FormattedMessage id="audit.search.signals.notConnected" />
      </p>
    );
  }

  if (signals.state === "property_mismatch") {
    return (
      <p className="text-sm text-pretty text-muted-foreground">
        <FormattedMessage
          id="audit.search.signals.propertyMismatch"
          values={{
            property: signals.property,
            mono: (chunks) => <code>{chunks}</code>,
          }}
        />
      </p>
    );
  }

  if (signals.state === "no_data") {
    return (
      <div className="space-y-2">
        <p className="text-sm text-pretty text-muted-foreground">
          <FormattedMessage
            id="audit.search.signals.noData"
            values={{ window: formatWindow(intl, signals.window.current) }}
          />
        </p>
        <SourceLine property={signals.property} window={signals.window} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <TrafficBlock traffic={signals.traffic} />
      <Top10DropBlock drop={signals.droppedFromTop10} />
      <SourceLine property={signals.property} window={signals.window} />
    </div>
  );
}

type ReadySignals = Extract<AuditSearchSignals, { state: "ready" }>;

function TrafficBlock({ traffic }: { traffic: ReadySignals["traffic"] }) {
  const intl = useIntl();
  const stat = (
    label: string,
    value: number,
    delta: number,
    previous: number,
  ): Stat => ({
    label,
    value: intl.formatNumber(value),
    delta:
      delta === 0
        ? null
        : {
            text: intl.formatNumber(Math.abs(delta)),
            improved: delta > 0,
          },
    detail: intl.formatMessage(
      { id: "audit.search.signals.vsPrevious" },
      { previous: intl.formatNumber(previous) },
    ),
  });
  return (
    <div className="grid grid-cols-2 gap-5 sm:max-w-xl">
      {[
        stat(
          intl.formatMessage({ id: "audit.search.signals.metricClicks" }),
          traffic.clicks,
          traffic.clicksDelta,
          traffic.prevClicks,
        ),
        stat(
          intl.formatMessage({ id: "audit.search.signals.metricImpressions" }),
          traffic.impressions,
          traffic.impressionsDelta,
          traffic.prevImpressions,
        ),
      ].map((item, index) => (
        <div key={index} className="min-w-0">
          <StatBody {...item} />
        </div>
      ))}
    </div>
  );
}

function Top10DropBlock({ drop }: { drop: ReadySignals["droppedFromTop10"] }) {
  const intl = useIntl();

  if (drop.total === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        <FormattedMessage id="audit.search.signals.top10Empty" />
      </p>
    );
  }

  return (
    <div>
      <h4 className="flex items-center gap-2 text-sm font-medium">
        <FormattedMessage
          id="audit.search.signals.top10Header"
          values={{ count: drop.total }}
        />
      </h4>
      <ul className="mt-1 divide-y divide-border">
        {drop.pages.map((page) => (
          <li
            key={page.url}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-[13px]"
          >
            <span className="flex min-w-0 flex-1 basis-60 items-center gap-1">
              <span className="truncate">{page.url}</span>
              {page.safeUrl && (
                <a
                  href={page.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={page.url}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="size-3.5" />
                </a>
              )}
            </span>
            <Badge tone="warning">
              <FormattedMessage
                id="audit.search.signals.positionChange"
                values={{
                  from: page.prevPosition.toFixed(1),
                  to:
                    page.position === null
                      ? intl.formatMessage({
                          id: "audit.search.signals.notInResults",
                        })
                      : page.position.toFixed(1),
                }}
              />
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SourceLine({
  property,
  window,
}: {
  property: string;
  window: ReadySignals["window"];
}) {
  const intl = useIntl();
  return (
    <p className="text-xs text-muted-foreground">
      <FormattedMessage
        id="audit.search.signals.sourceLine"
        values={{
          property,
          current: formatWindow(intl, window.current),
          previous: formatWindow(intl, window.previous),
        }}
      />
    </p>
  );
}

function formatWindow(
  intl: IntlShape,
  window: { from: string; to: string },
): string {
  return intl.formatMessage({ id: "audit.search.signals.windowRange" }, window);
}
