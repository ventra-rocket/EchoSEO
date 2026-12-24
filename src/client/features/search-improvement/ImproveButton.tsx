import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { searchTasksQueryKey } from "@/client/features/search-improvement/searchTaskQueries";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Button } from "@/client/ui/button";
import { addSearchTask } from "@/serverFunctions/searchImprovement";

/** Starts working on a page for one search, and opens its brief. */
export function useAddSearchTask(projectId: string) {
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pair: { pageUrl: string; query: string }) =>
      addSearchTask({ data: { projectId, ...pair } }),
    onSuccess: ({ taskId }) => {
      void queryClient.invalidateQueries({
        queryKey: searchTasksQueryKey(projectId),
      });
      void navigate({
        to: "/p/$projectId/improvements/$taskId",
        params: { projectId, taskId },
      });
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "improve.add.error" }),
        ),
      ),
  });
}

export function ImproveButton({
  projectId,
  pageUrl,
  query,
}: {
  projectId: string;
  pageUrl: string;
  query: string;
}) {
  const intl = useIntl();
  const add = useAddSearchTask(projectId);
  return (
    <Button
      variant="secondary"
      size="xs"
      loading={add.isPending}
      aria-label={intl.formatMessage({ id: "improve.start.aria" }, { query })}
      onClick={() => add.mutate({ pageUrl, query })}
    >
      <FormattedMessage id="improve.start" />
    </Button>
  );
}
