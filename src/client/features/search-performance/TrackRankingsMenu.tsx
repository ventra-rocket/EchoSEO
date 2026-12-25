import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LineChart } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { TableBulkMenuButton } from "@/client/components/table/TableBulkActionBar";
import { LOCATIONS } from "@/client/features/keywords/locations";
import { resetRankTrackingSearchActuals } from "@/client/features/rank-tracking/useRankTrackingSearchActuals";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { opensInApp } from "@/client/lib/menu-link";
import { captureClientEvent } from "@/client/lib/posthog";
import { Menu, type MenuItem, type MenuSection } from "@/client/ui/menu";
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
  const navigate = useNavigate();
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

  const items: MenuItem[] | MenuSection[] = configsQuery.isPending
    ? [
        {
          id: "loading",
          label: intl.formatMessage({ id: "searchPerf.trackRankings.loading" }),
          disabled: true,
        },
      ]
    : configs.length === 0
      ? [
          {
            id: "setUp",
            label: intl.formatMessage({ id: "searchPerf.trackRankings.setUp" }),
            href: `/p/${projectId}/rank-tracking`,
          },
        ]
      : [
          {
            id: "trackers",
            label: intl.formatMessage({
              id: "searchPerf.trackRankings.menuTitle",
            }),
            items: configs.map((config) => ({
              id: config.id,
              label: `${config.domain} · ${LOCATIONS[config.locationCode] ?? config.locationCode}`,
              disabled: add.isPending || trackable.length === 0,
            })),
          },
        ];

  return (
    <Menu
      side="top"
      align="end"
      aria-label={intl.formatMessage({ id: "searchPerf.trackRankings.button" })}
      trigger={
        <TableBulkMenuButton icon={<LineChart />} loading={add.isPending}>
          <FormattedMessage id="searchPerf.trackRankings.button" />
        </TableBulkMenuButton>
      }
      items={items}
      onSelect={(item, event) => {
        if (!item.href) add.mutate(item.id);
        else if (opensInApp(event)) {
          void navigate({
            to: "/p/$projectId/rank-tracking",
            params: { projectId },
          });
        }
      }}
    />
  );
}
