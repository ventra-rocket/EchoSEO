import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown, LineChart, Loader2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { LOCATIONS } from "@/client/features/keywords/locations";
import { resetRankTrackingSearchActuals } from "@/client/features/rank-tracking/useRankTrackingSearchActuals";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import {
  addTrackingKeywords,
  getRankTrackingConfigs,
} from "@/serverFunctions/rank-tracking";

// addTrackingKeywords' schema caps each keyword at this length; one overlong
// query would fail the whole request.
const MAX_TRACKED_KEYWORD_LENGTH = 200;

/** Bulk action: add the selected queries to one of the project's rank trackers.
 *  Adding keywords may start a rank check, as on the rank-tracking page. */
export function TrackRankingsMenu({
  projectId,
  queries,
  sourceFeature,
  onAdded,
}: {
  projectId: string;
  queries: string[];
  sourceFeature: string;
  onAdded: () => void;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const configsQuery = useQuery({
    queryKey: ["rankTrackingConfigs", projectId],
    queryFn: () => getRankTrackingConfigs({ data: { projectId } }),
  });
  const configs = configsQuery.data ?? [];
  const trackable = queries.filter(
    (query) => query.length <= MAX_TRACKED_KEYWORD_LENGTH,
  );

  const add = useMutation({
    mutationFn: (configId: string) =>
      addTrackingKeywords({
        data: {
          projectId,
          configId,
          keywords: trackable,
        },
      }),
    onSuccess: (result, configId) => {
      captureClientEvent("rank_tracking:keywords_add", {
        source_feature: sourceFeature,
        keyword_count: result.added,
      });
      for (const key of [
        "rankTrackingResults",
        "rankTrackingCostEstimate",
        "rankTrackingLatestRun",
      ]) {
        void queryClient.invalidateQueries({
          queryKey: [key, projectId, configId],
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ["rankTrackingConfigSummaries", projectId],
      });
      resetRankTrackingSearchActuals(queryClient, projectId, configId);
      toast.success(
        intl.formatMessage(
          { id: "searchPerf.trackRankings.success" },
          { added: result.added, skipped: queries.length - result.added },
        ),
      );
      onAdded();
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "searchPerf.trackRankings.error" }),
        ),
      );
    },
  });

  return (
    <div className="dropdown dropdown-top dropdown-end">
      <button
        type="button"
        tabIndex={0}
        disabled={add.isPending}
        aria-haspopup="menu"
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm whitespace-nowrap text-base-content/85 hover:bg-base-content/10 disabled:opacity-50"
      >
        {add.isPending ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <LineChart className="size-3.5" />
        )}
        <FormattedMessage id="searchPerf.trackRankings.button" />
        <ChevronDown className="size-3 opacity-60" />
      </button>
      <ul
        tabIndex={0}
        role="menu"
        className="dropdown-content menu z-10 mb-2 w-72 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg"
      >
        {configsQuery.isPending ? (
          <li className="menu-disabled">
            <span>
              <FormattedMessage id="searchPerf.trackRankings.loading" />
            </span>
          </li>
        ) : configs.length === 0 ? (
          <li>
            <Link to="/p/$projectId/rank-tracking" params={{ projectId }}>
              <FormattedMessage id="searchPerf.trackRankings.setUp" />
            </Link>
          </li>
        ) : (
          <>
            <li className="menu-title">
              <FormattedMessage id="searchPerf.trackRankings.menuTitle" />
            </li>
            {configs.map((config) => (
              <li key={config.id}>
                <button
                  type="button"
                  disabled={add.isPending || trackable.length === 0}
                  onClick={() => add.mutate(config.id)}
                >
                  <span className="truncate">
                    {config.domain} &middot;{" "}
                    {LOCATIONS[config.locationCode] ?? config.locationCode}
                  </span>
                </button>
              </li>
            ))}
          </>
        )}
      </ul>
    </div>
  );
}
