import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { FormattedMessage, FormattedNumber, useIntl } from "react-intl";
import { LOCATIONS } from "@/client/features/keywords/locations";
import {
  AlertTriangle,
  Archive,
  ChevronRight,
  Plus,
  SearchX,
  TrendingUp,
} from "lucide-react";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { cn } from "@/client/ui/lib/utils";
import { SkeletonList } from "@/client/ui/skeleton";
import {
  getRankTrackingConfigSummaries,
  updateRankTrackingConfig,
} from "@/serverFunctions/rank-tracking";
import type { MessageId } from "@/client/i18n/messages";
import type { RankTrackingSkipReason } from "@/shared/rank-tracking";
import { DomainListFilterBar } from "./RankTrackingFilters";
import {
  applyDomainListFilters,
  countActiveDomainListFilters,
  getDomainListFilterOptions,
} from "./rankTrackingFiltering";
import {
  EMPTY_DOMAIN_LIST_FILTERS,
  type DomainListFilters,
} from "./rankTrackingFilterTypes";
import { parseRankTimestamp } from "./rankTimestamps";
import { marketLabel } from "./RankTrackingMarketFields";
import { needsLanguageLabel } from "./rankTrackingMarkets";
import { DEVICE_SUMMARY_IDS, ScheduleSummary } from "./TrackerSummary";

type ConfigSummary = Awaited<
  ReturnType<typeof getRankTrackingConfigSummaries>
>[number];

// Below this many domains the list is short enough to scan by eye, so the
// filter controls are more chrome than help. Still shown if filters are active
// (e.g. archiving dropped the count) so they never get orphaned.
const FILTER_BAR_MIN_DOMAINS = 6;

// Tracker, keywords, schedule, last check, actions.
const COLUMNS = "lg:grid-cols-[minmax(0,1fr)_5rem_19rem_8rem_4rem] lg:gap-x-6";

// Every reason the cron can write must say something, or a config sits idle
// with the row looking healthy. Keyed on the writer's union so a new reason
// fails to compile until it has a line to show.
const SKIP_REASON_IDS: Record<RankTrackingSkipReason, MessageId> = {
  plan_required: "rank.config.domainList.row.planSkipped",
  key_missing: "rank.config.domainList.row.keySkipped",
  no_keywords: "rank.config.domainList.row.noKeywordsSkipped",
  insufficient_credits: "rank.config.domainList.row.creditsSkipped",
};

// last_skip_reason is free-form text in the schema, so a stored value the union
// no longer covers reads as "nothing to show" rather than crashing a row.
const SKIP_REASON_ID_BY_VALUE: Record<string, MessageId | undefined> =
  SKIP_REASON_IDS;

export function RankTrackingDomainList({
  projectId,
  onAddDomain,
}: {
  projectId: string;
  onAddDomain: () => void;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [archiveTarget, setArchiveTarget] = useState<ConfigSummary | null>(
    null,
  );
  const [filters, setFilters] = useState<DomainListFilters>(
    EMPTY_DOMAIN_LIST_FILTERS,
  );
  const summariesQuery = useQuery({
    queryKey: ["rankTrackingConfigSummaries", projectId],
    queryFn: () => getRankTrackingConfigSummaries({ data: { projectId } }),
  });
  const summaries = summariesQuery.data;
  const allSummaries = useMemo(() => summaries ?? [], [summaries]);
  const filteredSummaries = useMemo(
    () => applyDomainListFilters(allSummaries, filters),
    [allSummaries, filters],
  );
  const filterOptions = useMemo(
    () => getDomainListFilterOptions(allSummaries),
    [allSummaries],
  );
  const activeFilterCount = countActiveDomainListFilters(filters);

  const archiveMutation = useMutation({
    mutationFn: (configId: string) =>
      updateRankTrackingConfig({
        data: { projectId, configId, isActive: false },
      }),
    onSuccess: () => {
      setArchiveTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ["rankTrackingConfigSummaries", projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["rankTrackingConfigs", projectId],
      });
      toast.success(
        intl.formatMessage({ id: "rank.config.domainList.archiveToast" }),
      );
    },
  });

  const addButton = (
    <Button size="lg" icon={<Plus />} onClick={onAddDomain}>
      <FormattedMessage id="rank.config.action.addDomain" />
    </Button>
  );

  return (
    <Page
      // Reuses the nav label rather than a second copy of the same two words:
      // a separate id would let the sidebar and the page heading drift apart.
      title={intl.formatMessage({ id: "nav.rankTracking" })}
      description={intl.formatMessage({ id: "rank.page.subtitle" })}
      actions={allSummaries.length > 0 ? addButton : null}
    >
      {summariesQuery.isPending ? (
        <Section>
          <SkeletonList
            rows={3}
            label={intl.formatMessage({ id: "ui.loading" })}
          />
        </Section>
      ) : summariesQuery.isError ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            summariesQuery.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void summariesQuery.refetch()}
          isRetrying={summariesQuery.isFetching}
        />
      ) : allSummaries.length === 0 ? (
        <Empty
          bordered
          size="lg"
          icon={<TrendingUp />}
          title={intl.formatMessage({
            id: "rank.config.domainList.empty.title",
          })}
          description={intl.formatMessage({
            id: "rank.config.domainList.empty.body",
          })}
          actions={addButton}
        />
      ) : (
        <Section
          flush
          title={
            <span className="flex items-center gap-2">
              <FormattedMessage id="rank.config.domainList.heading" />
              <Badge size="sm">{intl.formatNumber(allSummaries.length)}</Badge>
            </span>
          }
        >
          {(allSummaries.length >= FILTER_BAR_MIN_DOMAINS ||
            activeFilterCount > 0) && (
            <DomainListFilterBar
              filters={filters}
              options={filterOptions}
              activeFilterCount={activeFilterCount}
              onChange={setFilters}
              onReset={() => setFilters(EMPTY_DOMAIN_LIST_FILTERS)}
            />
          )}
          {filteredSummaries.length === 0 ? (
            <Empty
              role="status"
              icon={<SearchX />}
              title={intl.formatMessage({
                id: "rank.config.domainList.filterEmpty.title",
              })}
              description={intl.formatMessage({
                id: "rank.config.domainList.filterEmpty.body",
              })}
              actions={
                <Button
                  variant="secondary"
                  onClick={() => setFilters(EMPTY_DOMAIN_LIST_FILTERS)}
                >
                  <FormattedMessage id="rank.config.domainList.filterEmpty.clear" />
                </Button>
              }
            />
          ) : (
            <>
              <div
                className={cn(
                  "hidden border-b border-border px-5 py-2 text-xs font-medium text-muted-foreground lg:grid",
                  COLUMNS,
                )}
              >
                <span>
                  <FormattedMessage id="rank.config.form.domainLabel" />
                </span>
                <span className="text-right">
                  <FormattedMessage id="rank.config.domainList.row.keywordsLabel" />
                </span>
                <span>
                  <FormattedMessage id="rank.config.form.scheduleLabel" />
                </span>
                <span>
                  <FormattedMessage id="rank.config.domainList.row.lastCheckLabel" />
                </span>
              </div>
              <ul className="divide-y divide-border">
                {filteredSummaries.map((summary) => (
                  <DomainRow
                    key={summary.id}
                    projectId={projectId}
                    summary={summary}
                    showLanguage={needsLanguageLabel(summary, allSummaries)}
                    onArchive={() => setArchiveTarget(summary)}
                  />
                ))}
              </ul>
            </>
          )}
        </Section>
      )}

      {archiveTarget && (
        <Dialog
          open
          sheet
          onOpenChange={() => setArchiveTarget(null)}
          title={intl.formatMessage(
            { id: "rank.config.domainList.archiveModal.title" },
            { domain: archiveTarget.domain },
          )}
          description={intl.formatMessage({
            id: "rank.config.domainList.archiveModal.body",
          })}
          footer={
            <>
              <Button variant="ghost" onClick={() => setArchiveTarget(null)}>
                <FormattedMessage id="rank.config.action.cancel" />
              </Button>
              <Button
                variant="destructive"
                icon={<Archive />}
                loading={archiveMutation.isPending}
                onClick={() => archiveMutation.mutate(archiveTarget.id)}
              >
                <FormattedMessage id="rank.config.domainList.archiveModal.confirm" />
              </Button>
            </>
          }
        />
      )}
    </Page>
  );
}

function DomainRow({
  projectId,
  summary,
  showLanguage,
  onArchive,
}: {
  projectId: string;
  summary: ConfigSummary;
  /** Another tracker has this domain and country in another language. */
  showLanguage: boolean;
  onArchive: () => void;
}) {
  const intl = useIntl();
  const lastCheck = summary.lastRunCompletedAt
    ? intl.formatDate(parseRankTimestamp(summary.lastRunCompletedAt), {
        dateStyle: "medium",
      })
    : null;
  const archiveLabel = intl.formatMessage({
    id: "rank.config.domainList.row.archiveTitle",
  });
  const skipReasonId = summary.lastSkipReason
    ? SKIP_REASON_ID_BY_VALUE[summary.lastSkipReason]
    : undefined;
  return (
    <li
      className={cn(
        "group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors hover:bg-muted/40",
        COLUMNS,
      )}
    >
      <Link
        to="/p/$projectId/rank-tracking/$configId"
        params={{ projectId, configId: summary.id }}
        className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        aria-label={intl.formatMessage(
          { id: "rank.config.domainList.row.openAria" },
          { domain: summary.domain },
        )}
      />
      <div className="pointer-events-none min-w-0">
        <p className="truncate text-sm font-medium">{summary.domain}</p>
        <p className="truncate text-[13px] text-muted-foreground">
          {showLanguage
            ? marketLabel(summary)
            : (LOCATIONS[summary.locationCode] ?? "US")}
          {" · "}
          {intl.formatMessage({ id: DEVICE_SUMMARY_IDS[summary.devices] })}
        </p>
        {skipReasonId && (
          <p className="mt-1 flex items-start gap-1.5 text-[13px] text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <FormattedMessage id={skipReasonId} />
          </p>
        )}
      </div>
      {/* One wrapping line under the domain on small screens, columns above. */}
      <div className="pointer-events-none flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground lg:contents">
        <span className="lg:text-right lg:text-sm lg:font-medium lg:text-foreground lg:tabular-nums">
          <span className="lg:hidden">
            <FormattedMessage
              id="rank.config.domainList.row.keywordCount"
              values={{ count: summary.keywordCount }}
            />
          </span>
          <span className="max-lg:hidden">
            <FormattedNumber value={summary.keywordCount} />
          </span>
        </span>
        <span>
          <ScheduleSummary config={summary} />
        </span>
        <span className="tabular-nums">
          {lastCheck ? (
            <>
              <span className="lg:hidden">
                <FormattedMessage
                  id="rank.config.summary.lastCheck"
                  values={{ date: lastCheck }}
                />
              </span>
              <span className="max-lg:hidden">{lastCheck}</span>
            </>
          ) : (
            <FormattedMessage id="rank.config.domainList.row.neverChecked" />
          )}
        </span>
      </div>
      <div className="flex items-center justify-end gap-1 max-lg:col-start-2 max-lg:row-span-2 max-lg:row-start-1">
        <Button
          variant="ghost"
          className="relative"
          icon={<Archive />}
          aria-label={archiveLabel}
          title={archiveLabel}
          onClick={onArchive}
        />
        <ChevronRight
          aria-hidden
          className="pointer-events-none size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </div>
    </li>
  );
}
