import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";
import { useCallback, useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import { Page } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { getErrorCode } from "@/client/lib/error-messages";
import { BILLING_ROUTE } from "@/shared/billing";
import { useKeywordResearchController } from "@/client/features/keywords/state/useKeywordResearchController";
import type {
  KeywordResearchControllerInput,
  KeywordSubmitValues,
} from "@/client/features/keywords/state/useKeywordResearchController";
import { parseKeywordInput } from "@/client/features/keywords/state/keywordControllerActions";
import { useKeywordSearchParams } from "@/client/features/keywords/state/keywordControllerInternals";
import { DEFAULT_LOCATION_CODE } from "@/client/features/keywords/locations";
import type {
  KeywordSearchTabInput,
  SearchTab,
} from "@/client/features/search-tabs/types";
import { SearchTabStrip } from "@/client/features/search-tabs/SearchTabStrip";
import { useSearchTabNavigation } from "@/client/features/search-tabs/useSearchTabNavigation";
import { KeywordViewTabs } from "@/client/features/keyword-ideas/KeywordViewTabs";
import { Alert } from "@/client/ui/alert";
import { Button, buttonClass } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { KeywordResearchEmptyState } from "./KeywordResearchEmptyState";
import { KeywordResearchLoadingState } from "./KeywordResearchLoadingState";
import { KeywordResearchResults } from "./KeywordResearchResults";
import { KeywordResearchSearchBar } from "./KeywordResearchSearchBar";
import type { KeywordResearchControllerState } from "./types";

type Props = Omit<
  KeywordResearchControllerInput,
  "onFormSubmit" | "onGroupKeywordsChange"
>;
type KeywordSearchTab = SearchTab & { input: KeywordSearchTabInput };

function isKeywordSearchTab(tab: SearchTab): tab is KeywordSearchTab {
  return tab.input.type === "keyword";
}

export function KeywordResearchPage(input: Props) {
  const setSearchParams = useKeywordSearchParams();
  const projectId = input.projectId;

  const navigateToKeywordInput = useCallback(
    (tabInput: KeywordSearchTabInput | null) => {
      if (!tabInput) {
        setSearchParams({
          q: undefined,
          loc: undefined,
          kLimit: undefined,
          mode: undefined,
          cs: undefined,
          grp: undefined,
        });
        return;
      }

      setSearchParams({
        q: tabInput.keyword,
        loc:
          tabInput.locationCode === DEFAULT_LOCATION_CODE
            ? undefined
            : tabInput.locationCode,
        kLimit: tabInput.resultLimit === 150 ? undefined : tabInput.resultLimit,
        mode: tabInput.mode === "auto" ? undefined : tabInput.mode,
        cs: tabInput.clickstream ? true : undefined,
        grp: tabInput.groupKeywords ? true : undefined,
      });
    },
    [setSearchParams],
  );

  const urlInput = useMemo<KeywordSearchTabInput | null>(() => {
    const keywords = parseKeywordInput(input.keywordInput);
    const keyword = keywords[0];
    if (!keyword) return null;
    return {
      type: "keyword",
      keyword,
      locationCode: input.locationCode,
      resultLimit: input.resultLimit,
      mode: input.keywordMode,
      clickstream: input.clickstream,
      groupKeywords: input.groupKeywords,
    };
  }, [
    input.clickstream,
    input.groupKeywords,
    input.keywordInput,
    input.keywordMode,
    input.locationCode,
    input.resultLimit,
  ]);
  const searchTabs = useSearchTabNavigation({
    storageKey: `keyword:${projectId}`,
    urlInput,
    getLabel: useCallback(
      (tabInput) => (tabInput.type === "keyword" ? tabInput.keyword : ""),
      [],
    ),
    navigateToInput: useCallback(
      (tabInput) => {
        navigateToKeywordInput(tabInput?.type === "keyword" ? tabInput : null);
      },
      [navigateToKeywordInput],
    ),
  });

  const activeTab = useMemo<KeywordSearchTab | null>(() => {
    if (!urlInput) return null;
    const tab = searchTabs.tabs.find(
      (candidate) => candidate.id === searchTabs.activeTabId,
    );
    return tab && isKeywordSearchTab(tab) ? tab : null;
  }, [searchTabs.activeTabId, searchTabs.tabs, urlInput]);

  const onFormSubmit = useCallback(
    (value: KeywordSubmitValues) => {
      const keywords = parseKeywordInput(value.keyword);
      if (keywords.length === 0) return;

      const inputs: KeywordSearchTabInput[] = keywords.map((keyword) => ({
        type: "keyword",
        keyword,
        locationCode: value.locationCode,
        resultLimit: value.resultLimit,
        mode: value.mode,
        clickstream: value.clickstream,
        groupKeywords: value.groupKeywords,
      }));

      for (const tabInput of inputs) {
        searchTabs.openTab(tabInput);
      }
      navigateToKeywordInput(inputs.at(-1) ?? null);
    },
    [navigateToKeywordInput, searchTabs],
  );
  // Grouping is a per-search view option: it rewrites this search's tab and
  // URL (no new paid request) and leaves the saved default alone.
  const onGroupKeywordsChange = useCallback(
    (groupKeywords: boolean) => {
      if (!urlInput) return;
      const base = activeTab?.input ?? urlInput;
      const next: KeywordSearchTabInput = { ...base, groupKeywords };
      if (activeTab) searchTabs.updateTabInput(activeTab.id, next);
      navigateToKeywordInput(next);
    },
    [activeTab, navigateToKeywordInput, searchTabs, urlInput],
  );
  const showRecentSearches = useCallback(() => {
    searchTabs.setActiveTab(null);
    navigateToKeywordInput(null);
  }, [navigateToKeywordInput, searchTabs]);
  const controllerInput = useMemo<Props>(
    () =>
      activeTab
        ? {
            ...input,
            keywordInput: activeTab.input.keyword,
            locationCode: activeTab.input.locationCode,
            hasExplicitLocationCode: true,
            resultLimit: activeTab.input.resultLimit,
            keywordMode: activeTab.input.mode,
            clickstream: activeTab.input.clickstream,
            groupKeywords: activeTab.input.groupKeywords,
          }
        : input,
    [activeTab, input],
  );
  const controller = useKeywordResearchController({
    ...controllerInput,
    onFormSubmit,
    onGroupKeywordsChange,
  });

  return (
    <Page
      title={<FormattedMessage id="keywordResearch.page.title" />}
      description={<FormattedMessage id="keywordResearch.page.subtitle" />}
      actions={<KeywordViewTabs projectId={projectId} active="volume" />}
    >
      <KeywordResearchSearchBar controller={controller} />
      {controller.hasSearched ? (
        <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
          <Button
            variant="ghost"
            size="md"
            data-testid="keyword-research-recent-searches"
            className="-ml-2 px-2"
            icon={<ArrowLeft />}
            onClick={showRecentSearches}
          >
            <FormattedMessage id="keywordResearch.page.recentSearches" />
          </Button>
          <SearchTabStrip
            projectId={projectId}
            tabs={searchTabs.tabs}
            activeTabId={searchTabs.activeTabId}
            onSelect={searchTabs.selectTab}
            onClose={searchTabs.closeTab}
            onViewed={searchTabs.markTabViewed}
          />
        </div>
      ) : null}
      <KeywordResearchContent controller={controller} projectId={projectId} />
      {controller.showSaveDialog ? (
        <KeywordSaveDialog controller={controller} />
      ) : null}
    </Page>
  );
}

function KeywordResearchContent({
  controller,
  projectId,
}: {
  controller: KeywordResearchControllerState;
  projectId: string;
}) {
  if (controller.isLoading) {
    return <KeywordResearchLoadingState />;
  }

  if (controller.researchError) {
    const isCreditsError =
      getErrorCode(controller.researchMutationError) === "INSUFFICIENT_CREDITS";

    return isCreditsError ? (
      <Alert tone="danger">
        <p>{controller.researchError}</p>
        <Link
          to={BILLING_ROUTE}
          className={buttonClass("secondary", "sm", false, "mt-2.5")}
        >
          <FormattedMessage id="keywordResearch.page.error.goToBilling" />
        </Link>
      </Alert>
    ) : (
      <QueryErrorAlert
        message={controller.researchError}
        onRetry={controller.retrySearch}
      />
    );
  }

  if (controller.rows.length === 0) {
    return (
      <KeywordResearchEmptyState
        controller={controller}
        projectId={projectId}
      />
    );
  }

  return <KeywordResearchResults controller={controller} />;
}

function KeywordSaveDialog({
  controller,
}: {
  controller: KeywordResearchControllerState;
}) {
  const close = () => controller.setShowSaveDialog(false);
  return (
    <Dialog
      sheet
      open
      onOpenChange={close}
      title={
        <FormattedMessage
          id="keywordResearch.page.saveDialog.title"
          values={{ count: controller.selectedRows.size }}
        />
      }
      description={
        <FormattedMessage id="keywordResearch.page.saveDialog.body" />
      }
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            <FormattedMessage id="common.action.cancel" />
          </Button>
          <Button onClick={controller.confirmSave}>
            <FormattedMessage id="keywordResearch.page.saveDialog.confirm" />
          </Button>
        </>
      }
    />
  );
}
