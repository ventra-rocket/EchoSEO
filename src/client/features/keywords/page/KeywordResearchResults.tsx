import type { ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { SerpAnalysisCard } from "@/client/features/keywords/components";
import type { ResearchSource } from "@/client/features/keywords/keywordResearchTypes";
import { ungroupRows } from "@/client/features/keywords/groupSharedVolumeRows";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { cn } from "@/client/ui/lib/utils";
import { SegmentedControl } from "@/client/ui/segmented-control";
import { KeywordOverviewPanel } from "./KeywordOverviewPanel";
import { KeywordResultsCard } from "./KeywordResultsCard";
import type { KeywordResearchControllerState } from "./types";

// These labels keep source names localized in the fallback notice.
const SOURCE_LABEL_IDS: Record<ResearchSource, MessageId> = {
  related: "keywordResearch.mode.related",
  suggestions: "keywordResearch.mode.suggestions",
  ideas: "keywordResearch.mode.ideas",
  google_ads: "keywordResearch.mode.googleAds",
  blended: "keywordResearch.mode.blended",
};

type Props = {
  controller: KeywordResearchControllerState;
};

export function KeywordResearchResults({ controller }: Props) {
  const intl = useIntl();
  const { mobileTab, overviewKeyword } = controller;
  return (
    <>
      {controller.partialResults ? (
        <Alert tone="warning">
          <FormattedMessage id="keywordResearch.results.partial" />
        </Alert>
      ) : null}
      {controller.showApproximateMatchNotice ? (
        <ApproximateMatchNotice controller={controller} />
      ) : null}
      {overviewKeyword ? (
        <KeywordOverviewPanel keyword={overviewKeyword} />
      ) : null}
      {/* Below xl the table and the Google results take turns. */}
      <SegmentedControl
        aria-label={intl.formatMessage({ id: "keywordResearch.page.title" })}
        className="w-full xl:hidden"
        value={mobileTab}
        onValueChange={(next) =>
          controller.setMobileTab(next === "serp" ? "serp" : "keywords")
        }
        options={[
          {
            value: "keywords",
            label: intl.formatMessage(
              { id: "keywordResearch.results.tabKeywords" },
              { count: ungroupRows(controller.filteredRows).length },
            ),
          },
          {
            value: "serp",
            label: intl.formatMessage({
              id: "keywordResearch.results.serpHeading",
            }),
          },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div
          className={cn("min-w-0", mobileTab !== "keywords" && "max-xl:hidden")}
        >
          <KeywordResultsCard controller={controller} />
        </div>
        <div
          className={cn(
            "min-w-0 xl:sticky xl:top-6",
            mobileTab !== "serp" && "max-xl:hidden",
          )}
        >
          <SerpPanel controller={controller} />
        </div>
      </div>
    </>
  );
}

function ApproximateMatchNotice({ controller }: Props) {
  const intl = useIntl();
  return (
    <Alert tone="warning">
      <FormattedMessage
        id="keywordResearch.results.approximateMatch"
        values={{
          keyword: controller.searchedKeyword,
          b: (chunks: ReactNode) => (
            <span className="font-medium">{chunks}</span>
          ),
        }}
      />
      {controller.lastUsedFallback ? (
        <FormattedMessage
          id="keywordResearch.results.approximateMatchSource"
          values={{
            source: intl.formatMessage({
              id: SOURCE_LABEL_IDS[controller.lastResultSource],
            }),
          }}
        />
      ) : null}
    </Alert>
  );
}

function SerpPanel({ controller }: Props) {
  return (
    <Section
      flush
      title={<FormattedMessage id="keywordResearch.results.serpHeading" />}
      description={controller.activeSerpKeyword}
    >
      <SerpAnalysisCard
        items={controller.serpResults}
        keyword={controller.activeSerpKeyword}
        loading={controller.serpLoading}
        loadingMore={controller.serpLoadingMore}
        canLoadMore={controller.canLoadMoreSerp}
        deepDepth={controller.serpDeepDepth}
        error={controller.serpError}
        onRetry={controller.retrySerp}
        deepFetchFailed={controller.deepFetchFailed}
        page={controller.serpPage}
        pageSize={controller.SERP_PAGE_SIZE}
        onPageChange={controller.setSerpPage}
        seoKeyMissing={controller.seoKeyMissing}
      />
    </Section>
  );
}
