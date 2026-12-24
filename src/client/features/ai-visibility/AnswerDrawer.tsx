import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { AiSourceLabel } from "@/client/features/ai-search/components/AiSources";
import { MarkdownAnswer } from "@/client/features/ai-search/components/MarkdownAnswer";
import {
  formatModelLabel,
  getModelAccent,
} from "@/client/features/ai-search/platformLabels";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-visibility-answers-title"
        className="flex h-full w-full max-w-2xl flex-col bg-base-100 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-base-300 p-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-base-content/60">
              <FormattedMessage id="aiVisibility.answers.title" />
            </p>
            <h2 id="ai-visibility-answers-title" className="font-semibold">
              {prompt.text}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-label={intl.formatMessage({
              id: "aiVisibility.answers.close",
            })}
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </header>
        <div className="flex-1 space-y-6 overflow-y-auto p-4">
          {query.isPending ? (
            <Loader2 className="mx-auto size-6 animate-spin text-base-content/50" />
          ) : query.isError ? (
            <p role="alert" className="text-sm text-error">
              {getLocalizedErrorMessage(
                intl,
                query.error,
                intl.formatMessage({ id: "aiVisibility.answers.loadError" }),
              )}
            </p>
          ) : byRun.length === 0 ? (
            <p className="text-sm text-base-content/60">
              <FormattedMessage id="aiVisibility.answers.empty" />
            </p>
          ) : (
            byRun.map((group) => (
              <section key={group.runId} className="space-y-3">
                <h3 className="text-sm font-medium text-base-content/70">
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
                {group.answers.map((answer) => (
                  <AnswerCard key={answer.id} answer={answer} />
                ))}
              </section>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}

function AnswerCard({ answer }: { answer: AiVisibilityPromptAnswer }) {
  const intl = useIntl();
  const accent = getModelAccent(answer.engine);
  return (
    <article
      className={`space-y-3 rounded-lg border border-base-300 border-l-4 ${accent.border} p-3`}
    >
      <p className="flex items-center gap-2 text-sm font-medium">
        <span className={`size-2 rounded-full ${accent.dot}`} />
        {formatModelLabel(answer.engine)}
        {answer.modelName ? (
          <span className="text-xs font-normal text-base-content/50">
            {answer.modelName}
          </span>
        ) : null}
        {answer.source ? (
          <span className="ml-auto text-xs font-normal text-base-content/50">
            <AiSourceLabel source={answer.source} />
          </span>
        ) : null}
      </p>
      {answer.status === "failed" ? (
        <p className="text-sm text-warning">
          <FormattedMessage id="aiVisibility.answers.failed" />
          {answer.errorCode && isErrorCode(answer.errorCode) ? (
            <span className="block text-base-content/70">
              {getLocalizedErrorMessage(intl, new Error(answer.errorCode), "")}
            </span>
          ) : null}
        </p>
      ) : answer.status === "not_shown" ? (
        <p className="text-sm text-base-content/60">
          <FormattedMessage id="aiVisibility.answers.notShown" />
        </p>
      ) : answer.status === "pending" ? (
        <p className="text-sm text-base-content/60">
          <FormattedMessage id="aiVisibility.answers.pending" />
        </p>
      ) : (
        <>
          {answer.mentions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-base-content/60">
                <FormattedMessage id="aiVisibility.answers.brands" />
              </span>
              {answer.mentions.map((mention) => (
                <span
                  key={mention.domain}
                  className={`badge badge-sm ${mention.mentioned ? (mention.own ? "badge-success" : "badge-warning") : "badge-ghost"}`}
                >
                  {mention.name} ·{" "}
                  <FormattedMessage
                    id={
                      mention.mentioned
                        ? "aiVisibility.answers.mentioned"
                        : "aiVisibility.answers.notMentioned"
                    }
                  />
                  {mention.cited ? (
                    <>
                      {" · "}
                      <FormattedMessage id="aiVisibility.answers.cited" />
                    </>
                  ) : null}
                </span>
              ))}
            </div>
          ) : null}
          {answer.answerText ? (
            <MarkdownAnswer text={answer.answerText} />
          ) : (
            <p className="text-sm text-base-content/60">
              <FormattedMessage id="aiVisibility.answers.emptyAnswer" />
            </p>
          )}
          {answer.citations.length > 0 ? (
            <div className="space-y-1">
              <p className="text-xs font-medium text-base-content/60">
                <FormattedMessage id="aiVisibility.answers.sources" />
              </p>
              <ol className="list-decimal space-y-0.5 pl-5 text-xs">
                {answer.citations.map((citation) => (
                  <li key={citation.position}>
                    <SafeExternalLink
                      url={citation.url}
                      label={citation.title || citation.domain}
                      className="link link-hover inline-flex items-center gap-1"
                    />
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </>
      )}
    </article>
  );
}
