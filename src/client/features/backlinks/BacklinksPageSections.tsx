import { useEffect, useMemo } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import type { OnChangeFn, SortingState } from "@tanstack/react-table";
import type { MessageId } from "@/client/i18n/messages";
import { BacklinksFilterPanel } from "./BacklinksFilterPanel";
import { BacklinksTable } from "./BacklinksTable";
import { ReferringDomainsTable } from "./ReferringDomainsTable";
import { TopPagesTable } from "./TopPagesTable";
import type {
  BacklinksSearchState,
  BacklinksTabRows,
} from "./backlinksPageTypes";
import { TAB_DESCRIPTIONS } from "./backlinksPageUtils";
import {
  BacklinksActionsMenu,
  BacklinksExportMenu,
} from "./BacklinksToolbarMenus";
import { buildBacklinksTabExport } from "./export";
import type { BacklinksDomainExpansion } from "./useBacklinksDomainExpansion";
import type { BacklinksFiltersState } from "./useBacklinksFilters";
import { useAhrefsDomainRatings } from "./useAhrefsDomainRatings";
import { Section } from "@/client/components/Page";
import { TablePagination } from "@/client/components/table/TablePagination";
import { FilterToggleButton } from "@/client/features/domain/components/FilterToggleButton";
import { TableLoadingRows } from "@/client/features/domain/components/TableLoadingRows";
import { Alert } from "@/client/ui/alert";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { Tabs, TabsList, TabsTrigger } from "@/client/ui/tabs";
import {
  BACKLINKS_PAGE_SIZES,
  DEFAULT_BACKLINKS_SPAM_THRESHOLD,
  type BacklinksTab,
} from "@/types/schemas/backlinks";

const BACKLINKS_RESULTS_TABS: Array<{
  tab: BacklinksSearchState["tab"];
  labelId: MessageId;
}> = [
  { tab: "backlinks", labelId: "backlinksTables.metric.backlinks" },
  { tab: "domains", labelId: "backlinksTables.metric.referringDomains" },
  { tab: "pages", labelId: "backlinksTables.tab.pages" },
];

export function BacklinksResultsCard({
  projectId,
  activeTab,
  tabRows,
  filters,
  sorting,
  view,
  includeSpam,
  onIncludeSpamChange,
  domainExpansion,
  isTabLoading,
  tabErrorMessage,
  exportTarget,
  pagination,
  onPageChange,
  onPageSizeChange,
  onSortingChange,
  onTabChange,
  onViewChange,
}: {
  projectId: string;
  activeTab: BacklinksSearchState["tab"];
  tabRows: BacklinksTabRows;
  filters: BacklinksFiltersState;
  sorting: SortingState;
  view: "all" | undefined;
  includeSpam: boolean;
  onIncludeSpamChange: (includeSpam: boolean) => void;
  domainExpansion: BacklinksDomainExpansion;
  isTabLoading: boolean;
  tabErrorMessage: string | null;
  exportTarget: string;
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number | null;
    hasNextPage: boolean;
    isFetching: boolean;
  };
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextPageSize: number) => void;
  onSortingChange: OnChangeFn<SortingState>;
  onTabChange: (tab: BacklinksSearchState["tab"]) => void;
  onViewChange: (view: "all" | undefined) => void;
}) {
  const intl = useIntl();
  const {
    ratings: domainRatings,
    isLoading: isLoadingRatings,
    loadRatings,
  } = useAhrefsDomainRatings(projectId);
  const activeFilterCount = filters[activeTab].activeFilterCount;
  const exportTable = useMemo(
    () =>
      buildBacklinksTabExport({ tab: activeTab, rows: tabRows, domainRatings }),
    [activeTab, domainRatings, tabRows],
  );
  // Domains keyed by both tables that the DR column can enrich. Each table
  // holds the currently loaded page, so this changes as the user paginates.
  const ratableDomains = useMemo(
    () => collectRatableDomains(tabRows),
    [tabRows],
  );
  // Once the user has opted in, keep newly loaded domains enriched without a
  // re-click (e.g. after paging or switching to the Referring Domains tab).
  // KV-cached, so re-requesting already-known domains is nearly free.
  useEffect(() => {
    if (!domainRatings) return;
    const missing = ratableDomains.filter(
      (domain) => !Object.hasOwn(domainRatings, domain),
    );
    if (missing.length > 0) void loadRatings(missing);
  }, [domainRatings, ratableDomains, loadRatings]);

  return (
    <Section flush>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <Tabs
          variant="pill"
          value={activeTab}
          onValueChange={(next) => {
            const chosen = BACKLINKS_RESULTS_TABS.find(
              ({ tab }) => tab === next,
            );
            if (chosen) onTabChange(chosen.tab);
          }}
          className="min-w-0"
        >
          <TabsList aria-label={intl.formatMessage({ id: "nav.backlinks" })}>
            {BACKLINKS_RESULTS_TABS.map(({ labelId, tab }) => (
              <TabsTrigger key={tab} value={tab}>
                <FormattedMessage id={labelId} />
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-1">
          <BacklinksExportMenu
            activeTab={activeTab}
            exportTarget={exportTarget}
            headers={exportTable.headers}
            rows={exportTable.rows}
          />
          {activeTab !== "pages" ? (
            <BacklinksActionsMenu
              isLoadingRatings={isLoadingRatings}
              loadRatings={loadRatings}
              ratableDomains={ratableDomains}
            />
          ) : null}
        </div>
      </div>

      <p className="px-5 pt-3 text-[13px] text-pretty text-muted-foreground">
        <FormattedMessage id={TAB_DESCRIPTIONS[activeTab]} />
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-3 py-2">
        <FilterToggleButton
          label={intl.formatMessage({
            id: "domainTables.toolbar.filtersLabel",
          })}
          title={intl.formatMessage({
            id: "domainTables.toolbar.toggleFiltersTitle",
          })}
          open={filters.showFilters}
          activeCount={activeFilterCount}
          onToggle={() => filters.setShowFilters((current) => !current)}
        />
        {activeTab === "backlinks" ? (
          // Spam score is a heuristic, not a verdict on a link, so hiding
          // likely spam is a default the user can switch off.
          <label
            className="flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground max-sm:px-2"
            title={intl.formatMessage(
              { id: "backlinksTables.toolbar.includeSpamTitle" },
              { threshold: DEFAULT_BACKLINKS_SPAM_THRESHOLD },
            )}
          >
            <input
              type="checkbox"
              className="checkbox checkbox-xs"
              checked={includeSpam}
              onChange={(event) => onIncludeSpamChange(event.target.checked)}
            />
            <FormattedMessage
              id="backlinksTables.toolbar.includeSpam"
              values={{ threshold: DEFAULT_BACKLINKS_SPAM_THRESHOLD }}
            />
          </label>
        ) : null}
        {activeTab === "backlinks" ? (
          <SegmentedControl
            size="sm"
            className="sm:ml-auto"
            aria-label={intl.formatMessage({
              id: "backlinksTables.toolbar.viewAriaLabel",
            })}
            value={view ?? "onePerDomain"}
            options={[
              {
                value: "onePerDomain",
                label: intl.formatMessage({
                  id: "backlinksTables.toolbar.onePerDomain",
                }),
                title: intl.formatMessage({
                  id: "backlinksTables.toolbar.onePerDomainTitle",
                }),
              },
              {
                value: "all",
                label: intl.formatMessage({
                  id: "backlinksTables.toolbar.allLinks",
                }),
                title: intl.formatMessage({
                  id: "backlinksTables.toolbar.allLinksTitle",
                }),
              },
            ]}
            onValueChange={(next) =>
              onViewChange(next === "all" ? "all" : undefined)
            }
          />
        ) : null}
      </div>

      {filters.showFilters ? (
        <BacklinksFilterPanel
          activeTab={activeTab}
          filters={filters}
          onApplied={() => onPageChange(1)}
        />
      ) : null}

      <div>
        {tabErrorMessage ? (
          <div className="p-5">
            <Alert tone="danger">{tabErrorMessage}</Alert>
          </div>
        ) : null}
        {isTabLoading && !tabErrorMessage ? (
          <TableLoadingRows
            label={intl.formatMessage({ id: TAB_LOADING_LABELS[activeTab] })}
          />
        ) : null}
        {!isTabLoading && !tabErrorMessage ? (
          <>
            {activeTab === "backlinks" ? (
              <BacklinksTable
                rows={tabRows.backlinks}
                domainRatings={domainRatings}
                sorting={sorting}
                onSortingChange={onSortingChange}
                expansion={view === "all" ? null : domainExpansion}
              />
            ) : null}
            {activeTab === "domains" ? (
              <ReferringDomainsTable
                rows={tabRows.referringDomains}
                domainRatings={domainRatings}
                sorting={sorting}
                onSortingChange={onSortingChange}
              />
            ) : null}
            {activeTab === "pages" ? (
              <TopPagesTable
                rows={tabRows.topPages}
                sorting={sorting}
                onSortingChange={onSortingChange}
              />
            ) : null}
          </>
        ) : null}
      </div>

      {/* Kept visible on tab errors so a failing page still offers a way back. */}
      <TablePagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        pageSizes={BACKLINKS_PAGE_SIZES}
        totalCount={pagination.totalCount}
        hasNextPage={pagination.hasNextPage}
        isLoading={pagination.isFetching}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </Section>
  );
}

const TAB_LOADING_LABELS: Record<BacklinksTab, MessageId> = {
  backlinks: "backlinksTables.tab.loading.backlinks",
  domains: "backlinksTables.tab.loading.domains",
  pages: "backlinksTables.tab.loading.pages",
};

/** Unique domains the DR column keys on, from both the backlinks and referring
 * domains tables, normalized to match how each table renders its domain. */
function collectRatableDomains(tabRows: BacklinksTabRows): string[] {
  const domains = [
    ...tabRows.backlinks.map((row) => row.domainFrom?.replace(/^www\./, "")),
    ...tabRows.referringDomains.map((row) => row.domain),
  ];
  return [
    ...new Set(domains.filter((domain): domain is string => Boolean(domain))),
  ];
}
