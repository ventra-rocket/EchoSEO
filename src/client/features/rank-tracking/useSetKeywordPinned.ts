import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useIntl } from "react-intl";
import {
  type getLatestRankResults,
  setTrackingKeywordsPinned,
} from "@/serverFunctions/rank-tracking";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import type { SetKeywordPinned } from "./rankTrackingPins";

type RankResults = Awaited<ReturnType<typeof getLatestRankResults>>;

/** Pins or unpins one keyword, moving the row before the save finishes. */
export function useSetKeywordPinned(
  projectId: string,
  configId: string,
): SetKeywordPinned {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const queryKey = ["rankTrackingResults", projectId, configId];

  const { mutate } = useMutation({
    mutationFn: (vars: { trackingKeywordId: string; pinned: boolean }) =>
      setTrackingKeywordsPinned({
        data: {
          projectId,
          configId,
          keywordIds: [vars.trackingKeywordId],
          pinned: vars.pinned,
        },
      }),
    // Every compare period's cached results, so the row moves at once.
    onMutate: async ({ trackingKeywordId, pinned }) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueriesData<RankResults>({ queryKey }, (old) =>
        old
          ? {
              ...old,
              rows: old.rows.map((row) =>
                row.trackingKeywordId === trackingKeywordId
                  ? { ...row, pinned }
                  : row,
              ),
            }
          : old,
      );
    },
    onError: (error) => {
      // Back to the stored pins.
      void queryClient.invalidateQueries({ queryKey });
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "rank.table.pin.errorDefault" }),
        ),
      );
    },
  });

  return mutate;
}
