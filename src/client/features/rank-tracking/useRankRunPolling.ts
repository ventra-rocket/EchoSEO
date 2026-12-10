import { useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getLatestRankRun } from "@/serverFunctions/rank-tracking";

/**
 * Polls the latest rank check run for a config, and refreshes the results
 * table, the distribution chart, the history matrix and keyword history once
 * per finished run it observes. Keyed on the run rather than on a seen
 * running→finished transition: a quick check can start and finish between two
 * polls, and a scheduled check or one started from another tab is never seen
 * running at all.
 */
export function useRankRunPolling(projectId: string, configId: string) {
  const queryClient = useQueryClient();
  const lastFinishedRunRef = useRef<string | undefined>(undefined);

  const { data: latestRun } = useQuery({
    queryKey: ["rankTrackingLatestRun", projectId, configId],
    queryFn: () => getLatestRankRun({ data: { projectId, configId } }),
    refetchInterval: (query) => {
      const run = query.state.data;
      const isFinished =
        run?.status === "completed" || run?.status === "failed";
      // A finished run is identified by id and status; anything else maps to
      // "" so the first poll always records something.
      const finishedKey = isFinished
        ? `${projectId}:${configId}:${run?.id}:${run?.status}`
        : "";
      const previousKey = lastFinishedRunRef.current;
      lastFinishedRunRef.current = finishedKey || previousKey || "";
      // The first poll on mount describes a run whose results the page's own
      // queries just loaded, so it only sets the mark.
      if (
        isFinished &&
        previousKey !== undefined &&
        previousKey !== finishedKey
      ) {
        for (const key of [
          "rankTrackingResults",
          "rankConfigTrend",
          "rankPositionMatrix",
          "rankKeywordHistory",
        ]) {
          void queryClient.invalidateQueries({
            queryKey: [key, projectId, configId],
          });
        }
      }

      // Keep polling active runs, including stale ones (they'll be cleaned up
      // by the next start and we want to show the transition).
      if (run?.status === "pending" || run?.status === "running") return 3000;
      // Slowly discover scheduled checks and checks started from another tab.
      return 30_000;
    },
  });

  return latestRun;
}
