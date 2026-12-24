import { useQuery } from "@tanstack/react-query";
import { MessageSquareDashed } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { AiSourceLabel } from "@/client/features/ai-search/components/AiSources";
import { EngineName } from "@/client/features/ai-search/components/EngineName";
import { MarkdownAnswer } from "@/client/features/ai-search/components/MarkdownAnswer";
import { SourceList } from "@/client/features/ai-search/components/SourceList";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Badge } from "@/client/ui/badge";
import { Dialog } from "@/client/ui/dialog";
import { Empty } from "@/client/ui/empty";
import { SkeletonText } from "@/client/ui/skeleton";
import { getAiVisibilityPromptAnswersFn } from "@/serverFunctions/ai-visibility";
import { isErrorCode } from "@/shared/error-codes";
import type {
  AiVisibilityPromptAnswer,
  AiVisibilityPromptRow,
} from "@/types/schemas/ai-visibility";

/**
 * Side drawer with one prompt's stored answers from its last few checks:
 * the answer text, which tracked brands it named or cited, and its sources.
 */
export function AnswerDrawer({
  projectId,
  prompt,
  onClose,
}: {
  projectId: string;
  prompt: AiVisibilityPromptRow;
  onClose: () => void;
}) {
  const intl = useIntl();
  const query = useQuery({
    queryKey: ["aiVisibilityAnswers", projectId, prompt.promptId],
    queryFn: () =>
      getAiVisibilityPromptAnswersFn({
        data: { projectId, promptId: prompt.promptId },
      }),
  });

  const byRun: {
    runId: string;
    createdAt: string;
    answers: AiVisibilityPromptAnswer[];
  }[] = [];
  for (const answer of query.data ?? []) {
    const group = byRun.find((entry) => entry.runId === answer.runId);
    if (group) group.answers.push(answer);
    else
      byRun.push({
        runId: answer.runId,
        createdAt: answer.runCreatedAt,
        answers: [answer],
      });
  }

  return (
    <Dialog
      open
      onOpenChange={onClose}
      title={prompt.text}
      description={<FormattedMessage id="aiVisibility.answers.title" />}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-2xl rounded-none border-y-0 border-r-0"
      bodyClassName="flex-1 border-t border-border mt-2"
    >
      {query.isPending ? (
        <div className="p-5">
          <SkeletonText
            lines={8}
            label={intl.formatMessage({ id: "ui.loading" })}
          />
        </div>
      ) : query.isError ? (
        <div className="p-5">
          <QueryErrorAlert
            message={getLocalizedErrorMessage(
              intl,
              query.error,
              intl.formatMessage({ id: "aiVisibility.answers.loadError" }),
            )}
            onRetry={() => void query.refetch()}
            isRetrying={query.isFetching}
          />
        </div>
      ) : byRun.length === 0 ? (
        <Empty
          icon={<MessageSquareDashed />}
          title={<FormattedMessage id="aiVisibility.answers.empty" />}
        />
      ) : (
        byRun.map((group) => (
          <section key={group.runId}>
            <h3 className="sticky top-0 z-10 border-b border-border bg-muted px-5 py-2 text-[13px] font-medium text-muted-foreground">
              <FormattedMessage
                id="aiVisibility.answers.checkedAt"
                values={{
                  date: intl.formatDate(group.createdAt, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                }}
              />
            </h3>
            <div className="divide-y divide-border border-b border-border">
              {group.answers.map((answer) => (
                <Answer key={answer.id} answer={answer} />
              ))}
            </div>
          </section>
        ))
      )}
    </Dialog>
  );
}

function Answer({ answer }: { answer: AiVisibilityPromptAnswer }) {
  return (
    <article className="space-y-4 px-5 py-5">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h4 className="text-sm font-semibold">
          <EngineName engine={answer.engine} />
        </h4>
        {answer.modelName ? (
          <code className="font-mono text-xs text-muted-foreground">
            {answer.modelName}
          </code>
        ) : null}
        {answer.source ? (
          <span className="text-xs text-muted-foreground sm:ml-auto">
            <AiSourceLabel source={answer.source} />
          </span>
        ) : null}
      </div>
      <AnswerBody answer={answer} />
    </article>
  );
}

function AnswerBody({ answer }: { answer: AiVisibilityPromptAnswer }) {
  const intl = useIntl();
  if (answer.status === "failed") {
    return (
      <div className="text-sm">
        <p className="text-amber-800 dark:text-amber-300">
          <FormattedMessage id="aiVisibility.answers.failed" />
        </p>
        {answer.errorCode && isErrorCode(answer.errorCode) ? (
          <p className="mt-1 text-muted-foreground">
            {getLocalizedErrorMessage(intl, new Error(answer.errorCode), "")}
          </p>
        ) : null}
      </div>
    );
  }
  if (answer.status === "not_shown" || answer.status === "pending") {
    return (
      <p className="text-sm text-muted-foreground">
        <FormattedMessage
          id={
            answer.status === "pending"
              ? "aiVisibility.answers.pending"
              : "aiVisibility.answers.notShown"
          }
        />
      </p>
    );
  }
  return (
    <>
      {answer.mentions.length > 0 ? (
        <ul
          aria-label={intl.formatMessage({ id: "aiVisibility.answers.brands" })}
          className="flex flex-wrap gap-1.5"
        >
          {answer.mentions.map((mention) => (
            <li key={mention.domain}>
              <BrandBadge mention={mention} />
            </li>
          ))}
        </ul>
      ) : null}
      {answer.answerText ? (
        <MarkdownAnswer text={answer.answerText} />
      ) : (
        <p className="text-sm text-muted-foreground">
          <FormattedMessage id="aiVisibility.answers.emptyAnswer" />
        </p>
      )}
      {answer.citations.length > 0 ? (
        <SourceList
          heading={<FormattedMessage id="aiVisibility.answers.sources" />}
          sources={answer.citations}
        />
      ) : null}
    </>
  );
}

function BrandBadge({
  mention,
}: {
  mention: AiVisibilityPromptAnswer["mentions"][number];
}) {
  const tone = !mention.mentioned
    ? "neutral"
    : mention.own
      ? "success"
      : "warning";
  return (
    <Badge tone={tone} dot>
      {mention.name}
      <span className="font-normal">
        <FormattedMessage
          id={
            mention.mentioned
              ? "aiVisibility.answers.mentioned"
              : "aiVisibility.answers.notMentioned"
          }
        />
        {mention.cited ? (
          <>
            {", "}
            <FormattedMessage id="aiVisibility.answers.cited" />
          </>
        ) : null}
      </span>
    </Badge>
  );
}
