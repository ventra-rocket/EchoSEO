import { useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AutumnProvider, useCustomer } from "autumn-js/react";
import { ArrowLeft, ListPlus, Plus, Settings } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  getLatestRankResults,
  estimateRankCheckCost,
} from "@/serverFunctions/rank-tracking";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { useSession } from "@/lib/auth-client";
import { getCustomerPlanStatus } from "@/client/features/billing/plan-detection";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import { Button, buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import type {
  RankTrackingConfig,
  ComparePeriod,
} from "@/types/schemas/rank-tracking";
import { AddKeywordsDialog } from "./AddKeywordsDialog";
import { CheckConfirmModal } from "./CheckConfirmModal";
import { FreePlanAlert } from "./FreePlanAlert";
import { RankTrackingKeywords } from "./RankTrackingKeywords";
import { RankTrackingLocationBar } from "./RankTrackingLocationBar";
import { RankTrackingOverview } from "./RankTrackingOverview";
import { RankTrackingRunAlerts } from "./RankTrackingRunAlerts";
import { RankTrackingSearchPerformanceHint } from "./RankTrackingSearchPerformanceHint";
import { RankTrackingStats } from "./RankTrackingStats";
import { RankTrackingViewControls } from "./RankTrackingViewControls";
import { TrackerSummaryLine } from "./TrackerSummary";
import { useRankCheckTrigger } from "./useRankCheckTrigger";
import { useRankRunPolling } from "./useRankRunPolling";
import {
  resetRankTrackingSearchActuals,
  useRankTrackingSearchActuals,
} from "./useRankTrackingSearchActuals";

type Props = {
  config: RankTrackingConfig;
  /** Every active tracker in the project. */
  configs: RankTrackingConfig[];
  projectId: string;
  onEdit: () => void;
  onAddLocation: () => void;
};

/** The way back to the tracker list, above the title. */
export function BackToTrackersLink({ projectId }: { projectId: string }) {
  return (
    <Link
      to="/p/$projectId/rank-tracking"
      params={{ projectId }}
      className={buttonClass("quiet", "sm")}
    >
      <ArrowLeft aria-hidden />
      <FormattedMessage id="rank.config.detail.backToDomains" />
    </Link>
  );
}

export function RankTrackingDomainDetail(props: Props) {
  return (
    <AutumnProvider>
      <RankTrackingDomainDetailInner {...props} />
    </AutumnProvider>
  );
}

function RankTrackingDomainDetailInner({
  config,
  configs,
  projectId,
  onEdit,
  onAddLocation,
}: Props) {
  const intl = useIntl();
  const { data: session } = useSession();
  const customerQuery = useCustomer({
    queryOptions: { enabled: Boolean(session?.user?.id) },
  });
  const isFreePlan =
    !!customerQuery.data &&
    getCustomerPlanStatus(customerQuery.data) === "free";

  const queryClient = useQueryClient();
  const [showAddKeywords, setShowAddKeywords] = useState(false);
  const [comparePeriod, setComparePeriod] = useState<ComparePeriod>(
    config.scheduleInterval === "daily"
      ? "1d"
      : config.scheduleInterval === "monthly"
        ? "30d"
        : "7d",
  );
  const [activeDevice, setActiveDevice] = useState<"desktop" | "mobile">(
    config.devices === "mobile" ? "mobile" : "desktop",
  );

  const resultsQuery = useQuery({
    queryKey: ["rankTrackingResults", projectId, config.id, comparePeriod],
    queryFn: () =>
      getLatestRankResults({
        data: { projectId, configId: config.id, comparePeriod },
      }),
  });

  const latestRun = useRankRunPolling(projectId, config.id);

  const { data: costEstimate } = useQuery({
    queryKey: ["rankTrackingCostEstimate", projectId, config.id],
    queryFn: () =>
      estimateRankCheckCost({ data: { projectId, configId: config.id } }),
  });

  const [pendingCheck, setPendingCheck] = useState<{
    count: number;
    keywordIds?: string[];
  } | null>(null);

  const handleKeywordsAdded = (result: {
    added: number;
    checkTriggered: boolean;
    checkScheduledSoon: boolean;
  }) => {
    void queryClient.invalidateQueries({
      queryKey: ["rankTrackingCostEstimate", projectId, config.id],
    });
    void queryClient.invalidateQueries({
      queryKey: ["rankTrackingResults", projectId, config.id],
    });
    void queryClient.invalidateQueries({
      queryKey: ["rankTrackingLatestRun", projectId, config.id],
    });
    // A newly tracked keyword must not merge against the overlay read taken
    // before it existed — see resetRankTrackingSearchActuals for why this has
    // to reset, not invalidate.
    resetRankTrackingSearchActuals(queryClient, projectId, config.id);
    setShowAddKeywords(false);
    captureClientEvent("rank_tracking:keywords_add");
    toast.success(
      intl.formatMessage(
        { id: "rank.config.detail.keywordsAddedToast" },
        { count: result.added },
      ),
    );
    if (result.checkScheduledSoon) {
      toast.info(
        intl.formatMessage({
          id: "rank.config.detail.checkScheduledSoonToast",
        }),
      );
    } else if (!result.checkTriggered && result.added > 0) {
      toast.info(
        intl.formatMessage({ id: "rank.config.detail.checkNowUseMenuToast" }),
      );
    }
  };

  const isRunning =
    (latestRun?.status === "pending" || latestRun?.status === "running") &&
    !latestRun?.maybeStale;
  const { startCheck, isBusy, isPending } = useRankCheckTrigger({
    configId: config.id,
    isRunning,
    projectId,
    onSettled: () => setPendingCheck(null),
  });

  const requestCheck = (count: number, keywordIds?: string[]) => {
    if (count < 50) {
      startCheck({ keywordIds });
      return;
    }

    if (isBusy) return;
    setPendingCheck({ count, keywordIds });
  };

  const {
    actuals: searchActuals,
    rows,
    exportContext: gscExport,
  } = useRankTrackingSearchActuals(
    projectId,
    config.id,
    resultsQuery.data?.rows,
  );

  const handleCheckNow = () => {
    const count = costEstimate?.keywordCount ?? rows?.length ?? 0;
    // Falling through silently on zero is indistinguishable from a hang: the
    // click produces no request, no toast and no disabled state, so the user
    // cannot tell whether the product is broken or the input is.
    if (count === 0) {
      toast.info(
        intl.formatMessage({
          id: "rank.config.detail.addKeywordsFirstToast",
        }),
      );
      return;
    }
    requestCheck(count);
  };

  const addKeywordsButton = (
    <Button size="lg" icon={<Plus />} onClick={() => setShowAddKeywords(true)}>
      <FormattedMessage id="rank.config.detail.addKeywords" />
    </Button>
  );
  const hasNoKeywords = rows?.length === 0;

  return (
    <Page
      back={<BackToTrackersLink projectId={projectId} />}
      title={config.domain}
      description={
        <TrackerSummaryLine
          config={config}
          lastCheckedAt={resultsQuery.data?.run?.lastCheckedAt}
          costUsd={
            costEstimate && costEstimate.keywordCount > 0
              ? costEstimate.costUsd
              : null
          }
        />
      }
      actions={
        <>
          <Button
            variant="secondary"
            size="lg"
            icon={<Settings />}
            onClick={onEdit}
          >
            <FormattedMessage id="rank.config.detail.configure" />
          </Button>
          {hasNoKeywords ? null : addKeywordsButton}
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RankTrackingLocationBar
          config={config}
          configs={configs}
          projectId={projectId}
          onAddLocation={onAddLocation}
        />
        {hasNoKeywords ? null : (
          <RankTrackingViewControls
            hasBothDevices={config.devices === "both"}
            activeDevice={activeDevice}
            onActiveDeviceChange={setActiveDevice}
            comparePeriod={comparePeriod}
            onComparePeriodChange={setComparePeriod}
          />
        )}
      </div>

      <div className="flex flex-col gap-3 empty:hidden">
        <RankTrackingRunAlerts
          config={config}
          latestRun={latestRun}
          projectId={projectId}
        />
        <FreePlanAlert visible={isFreePlan} />
      </div>

      {resultsQuery.isError ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            resultsQuery.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void resultsQuery.refetch()}
          isRetrying={resultsQuery.isFetching}
        />
      ) : hasNoKeywords ? (
        <Section>
          {/* No keywords, so a check has nothing to check. Name the action
              that actually moves the user forward. */}
          <Empty
            size="lg"
            icon={<ListPlus />}
            title={intl.formatMessage({ id: "rank.table.empty.title" })}
            description={intl.formatMessage({ id: "rank.table.empty.body" })}
            actions={addKeywordsButton}
          >
            <div className="max-w-md text-muted-foreground">
              <RankTrackingSearchPerformanceHint projectId={projectId} />
            </div>
          </Empty>
        </Section>
      ) : (
        <>
          <RankTrackingStats
            rows={rows}
            device={activeDevice}
            comparePeriod={comparePeriod}
          />
          <RankTrackingOverview
            device={activeDevice}
            projectId={projectId}
            configId={config.id}
          />
          <RankTrackingKeywords
            config={config}
            projectId={projectId}
            rows={rows}
            activeDevice={activeDevice}
            searchActuals={searchActuals}
            gsc={gscExport}
            latestRun={latestRun}
            isRunning={isRunning}
            onCheckNow={handleCheckNow}
            checkBusy={isBusy}
            checkDisabled={isFreePlan}
          />
        </>
      )}

      <AddKeywordsDialog
        open={showAddKeywords}
        onOpenChange={setShowAddKeywords}
        configId={config.id}
        projectId={projectId}
        onSuccess={handleKeywordsAdded}
      />
      {pendingCheck && (
        <CheckConfirmModal
          keywordCount={pendingCheck.count}
          devices={config.devices}
          serpDepth={config.serpDepth}
          isPending={isPending}
          onRunNow={() =>
            startCheck({
              keywordIds: pendingCheck.keywordIds,
            })
          }
          onCancel={() => setPendingCheck(null)}
        />
      )}
    </Page>
  );
}
