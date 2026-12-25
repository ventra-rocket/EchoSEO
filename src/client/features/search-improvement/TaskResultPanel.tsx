import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { FormattedMessage, useIntl, type IntlShape } from "react-intl";
import { toast } from "sonner";
import { Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import {
  searchTaskResultQueryOptions,
  searchTasksQueryKey,
} from "@/client/features/search-improvement/searchTaskQueries";
import {
  formatCount,
  formatPosition,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import type { MessageId } from "@/client/i18n/messages";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Alert, type AlertTone } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";
import { SkeletonText } from "@/client/ui/skeleton";
import { updateSearchTask } from "@/serverFunctions/searchImprovement";
import {
  RESULT_VERDICT_DAYS,
  type SearchTaskResult,
  type TaskVerdict,
} from "@/shared/search-improvement";

const VERDICT_IDS: Record<TaskVerdict, MessageId> = {
  better: "improve.verdict.better",
  worse: "improve.verdict.worse",
  mixed: "improve.verdict.mixed",
  unclear: "improve.verdict.unclear",
};
const VERDICT_TONES: Record<TaskVerdict, AlertTone> = {
  better: "success",
  worse: "danger",
  mixed: "warning",
  unclear: "neutral",
};

/** Today where the user is, as YYYY-MM-DD. */
function localToday(): string {
  return new Intl.DateTimeFormat("en-CA").format(new Date());
}

function formatDay(intl: IntlShape, date: string): string {
  return intl.formatDate(date, { dateStyle: "medium", timeZone: "UTC" });
}

export function TaskResultPanel({
  projectId,
  taskId,
  changedOn,
}: {
  projectId: string;
  taskId: string;
  changedOn: string | null;
}) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(changedOn ?? localToday());
  const save = useMutation({
    mutationFn: (next: string | null) =>
      updateSearchTask({ data: { projectId, taskId, changedOn: next } }),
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
    <Section title={intl.formatMessage({ id: "improve.result.title" })}>
      <div className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          <FormattedMessage id="improve.result.intro" />
        </p>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(date);
          }}
        >
          <Field
            id="task-changed-on"
            label={intl.formatMessage({ id: "improve.result.dateLabel" })}
          >
            <Input
              id="task-changed-on"
              type="date"
              required
              max={localToday()}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          <Button
            type="submit"
            loading={save.isPending}
            disabled={date === changedOn}
          >
            <FormattedMessage
              id={changedOn ? "improve.result.saveDate" : "improve.result.done"}
            />
          </Button>
          {changedOn ? (
            <Button
              variant="ghost"
              disabled={save.isPending}
              onClick={() => save.mutate(null)}
            >
              <FormattedMessage id="improve.result.reopen" />
            </Button>
          ) : null}
        </form>
        {changedOn ? (
          <ResultBody
            projectId={projectId}
            taskId={taskId}
            changedOn={changedOn}
          />
        ) : null}
      </div>
    </Section>
  );
}

function ResultBody({
  projectId,
  taskId,
  changedOn,
}: {
  projectId: string;
  taskId: string;
  changedOn: string;
}) {
  const intl = useIntl();
  const query = useQuery(
    searchTaskResultQueryOptions(projectId, taskId, changedOn),
  );
  if (query.isPending) return <SkeletonText lines={4} />;
  if (query.isError) {
    return (
      <QueryErrorAlert
        message={getLocalizedErrorMessage(
          intl,
          query.error,
          intl.formatMessage({ id: "common.error.default" }),
        )}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
      />
    );
  }
  if (!query.data.connected) {
    return (
      <p>
        <FormattedMessage id="improve.result.notConnected" />{" "}
        <Link
          to="/p/$projectId/search-performance"
          params={{ projectId }}
          search={{}}
          className="underline underline-offset-2"
        >
          <FormattedMessage id="nav.searchPerformance" />
        </Link>
      </p>
    );
  }
  const { result } = query.data;
  if (!result) return null;
  if (result.state === "expired") {
    return (
      <Alert tone="neutral">
        <FormattedMessage id="improve.result.expired" />
      </Alert>
    );
  }
  if (result.state === "waiting") {
    return (
      <Alert tone="info">
        <FormattedMessage
          id="improve.result.waiting"
          values={{ date: formatDay(intl, result.readyOn) }}
        />
      </Alert>
    );
  }
  return <ResultTable result={result} />;
}

function ResultTable({
  result,
}: {
  result: Extract<SearchTaskResult, { state: "ready" }>;
}) {
  const intl = useIntl();
  const { before, after, query, page, restOfSite, verdict } = result;
  const position = (value: number | null) =>
    value === null
      ? intl.formatMessage({ id: "improve.result.notShown" })
      : formatPosition(intl, value);
  const count = (value: number) => formatCount(intl, value);
  const rows: { id: MessageId; before: string; after: string }[] = [
    {
      id: "improve.result.row.queryPosition",
      before: position(query.before.position),
      after: position(query.after.position),
    },
    {
      id: "improve.result.row.queryImpressions",
      before: count(query.before.impressions),
      after: count(query.after.impressions),
    },
    {
      id: "improve.result.row.queryClicks",
      before: count(query.before.clicks),
      after: count(query.after.clicks),
    },
    {
      id: "improve.result.row.pageClicks",
      before: count(page.before.clicks),
      after: count(page.after.clicks),
    },
    {
      id: "improve.result.row.restClicks",
      before: count(restOfSite.before),
      after: count(restOfSite.after),
    },
  ];
  return (
    <div className="space-y-3">
      <Alert tone={verdict ? VERDICT_TONES[verdict] : "info"}>
        {verdict ? (
          <FormattedMessage id={VERDICT_IDS[verdict]} />
        ) : (
          <FormattedMessage
            id="improve.verdict.early"
            values={{ days: result.days, needed: RESULT_VERDICT_DAYS }}
          />
        )}
      </Alert>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th />
              {[before, after].map((period, index) => (
                <th key={period.startDate} className="text-right">
                  <FormattedMessage
                    id={
                      index === 0
                        ? "improve.result.before"
                        : "improve.result.after"
                    }
                  />
                  <span className="block text-xs font-normal">
                    {intl.formatDateTimeRange(
                      new Date(period.startDate),
                      new Date(period.endDate),
                      { day: "numeric", month: "short", timeZone: "UTC" },
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th className="font-normal">
                  <FormattedMessage id={row.id} />
                </th>
                <td className="text-right tabular-nums">{row.before}</td>
                <td className="text-right tabular-nums">{row.after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-muted-foreground">
        <FormattedMessage id="improve.result.caveat" />
      </p>
    </div>
  );
}
