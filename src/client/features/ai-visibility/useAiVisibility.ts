import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { toast } from "sonner";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import type { MessageId } from "@/client/i18n/messages";
import type { AiVisibilitySettingsInput } from "@/types/schemas/ai-visibility";
import {
  addAiVisibilityPromptsFn,
  getAiVisibility,
  removeAiVisibilityPromptFn,
  runAiVisibilityCheck,
  saveAiVisibilitySettings,
  updateAiVisibilityPromptFn,
} from "@/serverFunctions/ai-visibility";

const ACTIVE_RUN_POLL_MS = 5000;

function aiVisibilityQueryKey(projectId: string) {
  return ["aiVisibility", projectId] as const;
}

/** Stored results only — reading them never calls DataForSEO. */
export function useAiVisibilityOverview(projectId: string) {
  return useQuery({
    queryKey: aiVisibilityQueryKey(projectId),
    queryFn: () => getAiVisibility({ data: { projectId } }),
    // Poll while a run is collecting so answers appear as they arrive.
    refetchInterval: (query) => {
      const status = query.state.data?.latestRun?.status;
      return status === "queued" || status === "running"
        ? ACTIVE_RUN_POLL_MS
        : false;
    },
  });
}

/** One mutation with the page's toast and refresh conventions. */
function useAiVisibilityMutation<TInput, TResult>(
  projectId: string,
  mutationFn: (input: TInput) => Promise<TResult>,
  messages: { successId?: MessageId; errorId: MessageId },
  onSuccess?: (result: TResult) => void,
) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({
        queryKey: aiVisibilityQueryKey(projectId),
      });
      if (messages.successId) {
        toast.success(intl.formatMessage({ id: messages.successId }));
      }
      onSuccess?.(result);
    },
    onError: (error) => {
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: messages.errorId }),
        ),
      );
    },
  });
}

export function useAiVisibilityActions(projectId: string) {
  const intl = useIntl();
  const saveSettings = useAiVisibilityMutation(
    projectId,
    (data: AiVisibilitySettingsInput) => saveAiVisibilitySettings({ data }),
    {
      successId: "aiVisibility.settings.saved",
      errorId: "aiVisibility.settings.saveError",
    },
  );
  const addPrompts = useAiVisibilityMutation(
    projectId,
    (input: { prompts: string[]; topic: string }) =>
      addAiVisibilityPromptsFn({ data: { projectId, ...input } }),
    { errorId: "aiVisibility.prompts.addError" },
    (result) => {
      toast.success(
        intl.formatMessage({ id: "aiVisibility.prompts.added" }, result),
      );
    },
  );
  const updatePrompt = useAiVisibilityMutation(
    projectId,
    (input: { promptId: string; text: string; topic: string }) =>
      updateAiVisibilityPromptFn({ data: { projectId, ...input } }),
    {
      successId: "aiVisibility.prompts.updated",
      errorId: "aiVisibility.prompts.updateError",
    },
  );
  const removePrompt = useAiVisibilityMutation(
    projectId,
    (promptId: string) =>
      removeAiVisibilityPromptFn({ data: { projectId, promptId } }),
    {
      successId: "aiVisibility.prompts.removed",
      errorId: "aiVisibility.prompts.updateError",
    },
  );
  const runCheck = useAiVisibilityMutation(
    projectId,
    () => runAiVisibilityCheck({ data: { projectId } }),
    { errorId: "aiVisibility.run.errorDefault" },
    (result) => {
      if (result.ok) {
        toast.success(intl.formatMessage({ id: "aiVisibility.run.started" }));
      } else {
        toast.info(
          intl.formatMessage({ id: "aiVisibility.run.alreadyRunning" }),
        );
      }
    },
  );
  return { saveSettings, addPrompts, updatePrompt, removePrompt, runCheck };
}
