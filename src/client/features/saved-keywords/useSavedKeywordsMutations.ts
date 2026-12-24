import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { toast } from "sonner";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import {
  refreshSavedKeywordMetrics,
  removeSavedKeywords,
  updateSavedKeywordTags,
} from "@/serverFunctions/keywords";

/** Removes, tags and refreshes saved keywords, and reloads the list after. */
export function useSavedKeywordsMutations({
  projectId,
  onRemoved,
  onRemoveError,
  onTagged,
}: {
  projectId: string;
  onRemoved: () => void;
  onRemoveError: (message: string) => void;
  onTagged: () => void;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();

  const invalidateSavedKeywords = () =>
    queryClient.invalidateQueries({ queryKey: ["savedKeywords", projectId] });

  const removeMutation = useMutation({
    mutationFn: (savedKeywordIds: string[]) =>
      removeSavedKeywords({ data: { projectId, savedKeywordIds } }),
    onSuccess: (result) => {
      onRemoved();
      void invalidateSavedKeywords();
      captureClientEvent("saved_keywords:bulk_remove", {
        count: result.deletedCount,
      });
      toast.success(
        intl.formatMessage(
          { id: "saved.table.remove.success" },
          { count: result.deletedCount },
        ),
      );
    },
    onError: (error) => {
      onRemoveError(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "saved.table.remove.errorDefault" }),
        ),
      );
    },
  });

  const tagMutation = useMutation({
    mutationFn: (input: {
      savedKeywordIds: string[];
      addTags?: string[];
      removeTagIds?: string[];
    }) =>
      updateSavedKeywordTags({
        data: {
          projectId,
          savedKeywordIds: input.savedKeywordIds,
          addTags: input.addTags,
          removeTagIds: input.removeTagIds,
        },
      }),
    onSuccess: (result) => {
      onTagged();
      void invalidateSavedKeywords();
      toast.success(
        intl.formatMessage(
          { id: "saved.table.tagUpdate.success" },
          { count: result.taggedCount },
        ),
      );
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "saved.table.tagUpdate.errorDefault" }),
        ),
      );
    },
  });

  const refreshMetricsMutation = useMutation({
    mutationFn: () => refreshSavedKeywordMetrics({ data: { projectId } }),
    onSuccess: (result) => {
      void invalidateSavedKeywords();
      toast.success(
        intl.formatMessage(
          { id: "saved.table.metrics.success" },
          { count: result.updated },
        ),
      );
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "saved.table.metrics.errorDefault" }),
        ),
      );
    },
  });

  return { removeMutation, tagMutation, refreshMetricsMutation };
}
