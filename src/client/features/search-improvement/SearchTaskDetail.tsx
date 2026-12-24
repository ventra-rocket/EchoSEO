import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { toast } from "sonner";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { PageBriefPanel } from "@/client/features/search-improvement/PageBriefView";
import {
  searchTaskQueryOptions,
  searchTasksQueryKey,
} from "@/client/features/search-improvement/searchTaskQueries";
import { TaskResultPanel } from "@/client/features/search-improvement/TaskResultPanel";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { readableUrl } from "@/client/lib/readable-url";
import { Badge } from "@/client/ui/badge";
import { Button, buttonClass } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { SkeletonText } from "@/client/ui/skeleton";
import { Stepper } from "@/client/ui/stepper";
import { Textarea } from "@/client/ui/textarea";
import {
  deleteSearchTask,
  updateSearchTask,
} from "@/serverFunctions/searchImprovement";

export function SearchTaskDetail({
  projectId,
  taskId,
}: {
  projectId: string;
  taskId: string;
}) {
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const task = useQuery(searchTaskQueryOptions(projectId, taskId));
  const remove = useMutation({
    mutationFn: () => deleteSearchTask({ data: { projectId, taskId } }),
    onSuccess: async () => {
      await navigate({
        to: "/p/$projectId/improvements",
        params: { projectId },
      });
      void queryClient.invalidateQueries({
        queryKey: searchTasksQueryKey(projectId),
      });
    },
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "improve.save.error" }),
        ),
      ),
  });

  const back = (
    <Link
      to="/p/$projectId/improvements"
      params={{ projectId }}
      className={buttonClass("ghost", "sm", false, "-ml-3")}
    >
      <ArrowLeft />
      <FormattedMessage id="improve.back" />
    </Link>
  );

  if (!task.data) {
    return (
      <Page title={intl.formatMessage({ id: "nav.improvements" })} back={back}>
        {task.isError ? (
          <QueryErrorAlert
            message={getLocalizedErrorMessage(
              intl,
              task.error,
              intl.formatMessage({ id: "common.error.default" }),
            )}
            onRetry={() => void task.refetch()}
            isRetrying={task.isFetching}
          />
        ) : (
          <SkeletonText lines={4} />
        )}
      </Page>
    );
  }

  const { pageUrl, query, note, changedOn } = task.data;
  return (
    <Page
      back={back}
      title={query}
      badge={
        changedOn ? (
          <Badge tone="info" dot>
            <FormattedMessage
              id="improve.status.changed"
              values={{
                date: intl.formatDate(changedOn, {
                  dateStyle: "medium",
                  timeZone: "UTC",
                }),
              }}
            />
          </Badge>
        ) : (
          <Badge dot>
            <FormattedMessage id="improve.status.open" />
          </Badge>
        )
      }
      description={
        <SafeExternalLink
          url={pageUrl}
          label={readableUrl(pageUrl)}
          className="inline-flex items-center gap-1 break-all hover:text-foreground"
        />
      }
      actions={
        <Button
          variant="secondary"
          icon={<Trash2 />}
          aria-label={intl.formatMessage({ id: "improve.delete" })}
          onClick={() => setConfirming(true)}
        />
      }
    >
      <Stepper
        aria-label={query}
        steps={[
          {
            id: "brief",
            title: intl.formatMessage({ id: "improve.step.brief" }),
          },
          {
            id: "change",
            title: intl.formatMessage({ id: "improve.step.change" }),
          },
          {
            id: "measure",
            title: intl.formatMessage({ id: "improve.step.measure" }),
          },
        ]}
        current={changedOn ? 2 : 1}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <PageBriefPanel projectId={projectId} taskId={taskId} />
        <div className="space-y-6 lg:sticky lg:top-6">
          <TaskResultPanel
            key={changedOn}
            projectId={projectId}
            taskId={taskId}
            changedOn={changedOn}
          />
          <NoteForm projectId={projectId} taskId={taskId} note={note ?? ""} />
        </div>
      </div>
      <Dialog
        size="sm"
        open={confirming}
        onOpenChange={setConfirming}
        title={intl.formatMessage({ id: "improve.delete.title" })}
        description={intl.formatMessage({ id: "improve.delete.confirm" })}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              <FormattedMessage id="common.action.cancel" />
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() => remove.mutate()}
            >
              <FormattedMessage id="improve.delete.action" />
            </Button>
          </>
        }
      />
    </Page>
  );
}

function NoteForm({
  projectId,
  taskId,
  note,
}: {
  projectId: string;
  taskId: string;
  note: string;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(note);
  const save = useMutation({
    mutationFn: () =>
      updateSearchTask({
        data: { projectId, taskId, note: draft.trim() || null },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: searchTasksQueryKey(projectId),
      }),
    onError: (error) =>
      toast.error(
        getLocalizedErrorMessage(
          intl,
          error,
          intl.formatMessage({ id: "improve.save.error" }),
        ),
      ),
  });
  return (
    <Section title={intl.formatMessage({ id: "improve.note.label" })}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Textarea
          rows={3}
          maxLength={2000}
          aria-label={intl.formatMessage({ id: "improve.note.label" })}
          placeholder={intl.formatMessage({ id: "improve.note.placeholder" })}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          type="submit"
          variant="secondary"
          className="mt-3"
          loading={save.isPending}
          disabled={draft.trim() === note}
        >
          <FormattedMessage id="improve.note.save" />
        </Button>
      </form>
    </Section>
  );
}
