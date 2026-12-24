import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Plus, Wrench } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { useAddSearchTask } from "@/client/features/search-improvement/ImproveButton";
import { searchTasksQueryOptions } from "@/client/features/search-improvement/searchTaskQueries";
import type { MessageId } from "@/client/i18n/messages";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { readableUrl } from "@/client/lib/readable-url";
import { Badge } from "@/client/ui/badge";
import { Button, buttonClass } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { Field, Input } from "@/client/ui/input";
import { SkeletonList } from "@/client/ui/skeleton";
import type { listSearchTasks } from "@/serverFunctions/searchImprovement";

type SearchTask = Awaited<ReturnType<typeof listSearchTasks>>[number];

export function SearchTaskList({ projectId }: { projectId: string }) {
  const intl = useIntl();
  const tasks = useQuery(searchTasksQueryOptions(projectId));
  const [adding, setAdding] = useState(false);
  const addButton = (
    <Button icon={<Plus />} size="lg" onClick={() => setAdding(true)}>
      <FormattedMessage id="improve.add.submit" />
    </Button>
  );

  return (
    <Page
      title={intl.formatMessage({ id: "nav.improvements" })}
      description={intl.formatMessage({ id: "improve.subtitle" })}
      actions={tasks.data?.length ? addButton : null}
    >
      {tasks.isPending ? (
        <Section>
          <SkeletonList rows={3} />
        </Section>
      ) : tasks.isError ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            tasks.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void tasks.refetch()}
          isRetrying={tasks.isFetching}
        />
      ) : tasks.data.length === 0 ? (
        <Empty
          bordered
          size="lg"
          icon={<Wrench />}
          title={intl.formatMessage({ id: "improve.list.empty.title" })}
          description={intl.formatMessage({ id: "improve.list.empty.body" })}
          actions={
            <>
              <Link
                to="/p/$projectId/search-performance"
                params={{ projectId }}
                search={{}}
                className={buttonClass("primary", "lg")}
              >
                <FormattedMessage id="nav.searchPerformance" />
              </Link>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setAdding(true)}
              >
                <FormattedMessage id="improve.add.submit" />
              </Button>
            </>
          }
        />
      ) : (
        <>
          <TaskGroup
            titleId="improve.list.open"
            tasks={tasks.data.filter((task) => !task.changedOn)}
          />
          <TaskGroup
            titleId="improve.list.changed"
            tasks={tasks.data.filter((task) => task.changedOn)}
          />
        </>
      )}
      <AddTaskDialog
        projectId={projectId}
        open={adding}
        onOpenChange={setAdding}
      />
    </Page>
  );
}

function TaskGroup({
  titleId,
  tasks,
}: {
  titleId: MessageId;
  tasks: SearchTask[];
}) {
  const intl = useIntl();
  if (tasks.length === 0) return null;
  return (
    <Section
      flush
      title={
        <span className="flex items-center gap-2">
          <FormattedMessage id={titleId} />
          <Badge size="sm">{intl.formatNumber(tasks.length)}</Badge>
        </span>
      }
    >
      <ul className="divide-y divide-border">
        {tasks.map((task) => (
          <li key={task.id}>
            <Link
              to="/p/$projectId/improvements/$taskId"
              params={{ projectId: task.projectId, taskId: task.id }}
              className="group flex items-center gap-4 px-5 py-3.5 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {task.query}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {readableUrl(task.pageUrl)}
                </span>
              </span>
              {task.changedOn ? (
                <Badge tone="info" className="max-sm:hidden">
                  {intl.formatMessage(
                    { id: "improve.status.changed" },
                    {
                      date: intl.formatDate(task.changedOn, {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      }),
                    },
                  )}
                </Badge>
              ) : null}
              <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function AddTaskDialog({
  projectId,
  open,
  onOpenChange,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const intl = useIntl();
  const add = useAddSearchTask(projectId);
  const [pageUrl, setPageUrl] = useState("");
  const [query, setQuery] = useState("");
  return (
    <Dialog
      sheet
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage({ id: "improve.add.title" })}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            <FormattedMessage id="common.action.cancel" />
          </Button>
          <Button type="submit" form="add-search-task" loading={add.isPending}>
            <FormattedMessage id="improve.add.submit" />
          </Button>
        </>
      }
    >
      <form
        id="add-search-task"
        className="space-y-4 pb-2"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate({ pageUrl: pageUrl.trim(), query: query.trim() });
        }}
      >
        <Field
          id="task-page"
          label={intl.formatMessage({ id: "improve.field.page" })}
        >
          <Input
            id="task-page"
            type="url"
            size="lg"
            required
            maxLength={2048}
            placeholder={intl.formatMessage({
              id: "improve.field.pageExample",
            })}
            value={pageUrl}
            onChange={(event) => setPageUrl(event.target.value)}
          />
        </Field>
        <Field
          id="task-query"
          label={intl.formatMessage({ id: "improve.field.query" })}
        >
          <Input
            id="task-query"
            size="lg"
            required
            maxLength={500}
            placeholder={intl.formatMessage({
              id: "improve.field.queryExample",
            })}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  );
}
