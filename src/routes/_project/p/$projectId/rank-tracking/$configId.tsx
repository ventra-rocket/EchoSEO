import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FormattedMessage } from "react-intl";
import {
  getRankTrackingConfigSummaries,
  getRankTrackingConfigs,
} from "@/serverFunctions/rank-tracking";
import { RankTrackingDomainDetail } from "@/client/features/rank-tracking/RankTrackingDomainDetail";
import { RankTrackingConfigModal } from "@/client/features/rank-tracking/RankTrackingConfigModal";
import { RankTrackingLocationBar } from "@/client/features/rank-tracking/RankTrackingLocationBar";

export const Route = createFileRoute(
  "/_project/p/$projectId/rank-tracking/$configId",
)({
  component: RankTrackingConfigRoute,
});

function RankTrackingConfigRoute() {
  const { projectId, configId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showAddLocation, setShowAddLocation] = useState(false);

  const { data: configs, isPending } = useQuery({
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

  const config = configs?.find((c) => c.id === configId) ?? null;

  const invalidateConfigs = () => {
    void queryClient.invalidateQueries({
      queryKey: ["rankTrackingConfigs", projectId],
    });
    void queryClient.invalidateQueries({
      queryKey: ["rankTrackingConfigSummaries", projectId],
    });
  };

  const handleBack = () => {
    void navigate({
      to: "/p/$projectId/rank-tracking",
      params: { projectId },
    });
  };

  // `isPending`, not `isLoading`: a paused/disabled fetch leaves isLoading
  // false while data is still undefined, which fell through to "not found".
  if (isPending) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="loading loading-spinner loading-lg" />
      </div>
    );
  }

  if (!config) {
    return (
      <>
        <p className="text-sm text-base-content/70">
          <FormattedMessage id="rank.config.detail.notFound" />
        </p>
        <button className="btn btn-ghost btn-sm" onClick={handleBack}>
          <FormattedMessage id="rank.config.detail.backToDomains" />
        </button>
      </>
    );
  }

  return (
    <>
      <RankTrackingLocationBar
        config={config}
        configs={configs ?? []}
        projectId={projectId}
        onAddLocation={() => setShowAddLocation(true)}
      />
      <RankTrackingDomainDetail
        config={config}
        projectId={projectId}
        onBack={handleBack}
        onEdit={() => setShowConfigModal(true)}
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
