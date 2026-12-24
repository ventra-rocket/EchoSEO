import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { SearchX } from "lucide-react";
import {
  getRankTrackingConfigSummaries,
  getRankTrackingConfigs,
} from "@/serverFunctions/rank-tracking";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import {
  BackToTrackersLink,
  RankTrackingDomainDetail,
} from "@/client/features/rank-tracking/RankTrackingDomainDetail";
import { RankTrackingConfigModal } from "@/client/features/rank-tracking/RankTrackingConfigModal";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Empty } from "@/client/ui/empty";
import { Skeleton, SkeletonList } from "@/client/ui/skeleton";

export const Route = createFileRoute(
  "/_project/p/$projectId/rank-tracking/$configId",
)({
  component: RankTrackingConfigRoute,
});

function RankTrackingConfigRoute() {
  const intl = useIntl();
  const { projectId, configId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showAddLocation, setShowAddLocation] = useState(false);

  const configsQuery = useQuery({
    queryKey: ["rankTrackingConfigs", projectId],
    queryFn: () => getRankTrackingConfigs({ data: { projectId } }),
  });
  // Keyword counts for the add-location copy option; the domain list shares
  // this query, so it is usually cached already.
  const { data: summaries } = useQuery({
    queryKey: ["rankTrackingConfigSummaries", projectId],
    queryFn: () => getRankTrackingConfigSummaries({ data: { projectId } }),
    enabled: showAddLocation,
  });

  const config = configsQuery.data?.find((c) => c.id === configId) ?? null;

  const invalidateConfigs = () => {
    void queryClient.invalidateQueries({
      queryKey: ["rankTrackingConfigs", projectId],
    });
    void queryClient.invalidateQueries({
      queryKey: ["rankTrackingConfigSummaries", projectId],
    });
  };

  // `isPending`, not `isLoading`: a paused/disabled fetch leaves isLoading
  // false while data is still undefined, which fell through to "not found".
  if (configsQuery.isPending) {
    return (
      <Page
        back={<BackToTrackersLink projectId={projectId} />}
        title={<Skeleton className="h-8 w-56" />}
        description={<Skeleton className="h-4 w-80 max-w-full" />}
      >
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Section>
          <SkeletonList label={intl.formatMessage({ id: "ui.loading" })} />
        </Section>
      </Page>
    );
  }

  if (!config) {
    return (
      <Page
        back={<BackToTrackersLink projectId={projectId} />}
        title={intl.formatMessage({ id: "nav.rankTracking" })}
      >
        {configsQuery.isError ? (
          <QueryErrorAlert
            message={getLocalizedErrorMessage(
              intl,
              configsQuery.error,
              intl.formatMessage({ id: "common.error.default" }),
            )}
            onRetry={() => void configsQuery.refetch()}
            isRetrying={configsQuery.isFetching}
          />
        ) : (
          <Empty
            bordered
            size="lg"
            icon={<SearchX />}
            title={intl.formatMessage({ id: "rank.config.detail.notFound" })}
            description={intl.formatMessage({
              id: "rank.config.detail.notFoundBody",
            })}
          />
        )}
      </Page>
    );
  }

  return (
    <>
      <RankTrackingDomainDetail
        config={config}
        configs={configsQuery.data ?? []}
        projectId={projectId}
        onEdit={() => setShowConfigModal(true)}
        onAddLocation={() => setShowAddLocation(true)}
      />

      {showConfigModal && (
        <RankTrackingConfigModal
          projectId={projectId}
          existingConfig={config}
          onClose={() => setShowConfigModal(false)}
          onSaved={() => {
            setShowConfigModal(false);
            invalidateConfigs();
          }}
        />
      )}

      {showAddLocation && summaries && (
        <RankTrackingConfigModal
          // A fresh form per source tracker.
          key={config.id}
          projectId={projectId}
          addLocationFrom={{
            config,
            keywordCount:
              summaries.find((summary) => summary.id === config.id)
                ?.keywordCount ?? 0,
          }}
          onClose={() => setShowAddLocation(false)}
          onConfigCreated={invalidateConfigs}
          onSaved={(createdConfigId) => {
            setShowAddLocation(false);
            invalidateConfigs();
            if (createdConfigId) {
              void navigate({
                to: "/p/$projectId/rank-tracking/$configId",
                params: { projectId, configId: createdConfigId },
              });
            }
          }}
        />
      )}
    </>
  );
}
