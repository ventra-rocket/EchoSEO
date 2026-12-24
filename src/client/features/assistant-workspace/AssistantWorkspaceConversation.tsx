import { useAgent } from "agents/react";
import { useAgentChat } from "@cloudflare/ai-chat/react";
import type { UIMessage } from "ai";
import { ArrowUp, ArrowUpRight, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Markdown } from "@/client/components/Markdown";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { useAutosize } from "@/client/ui/chat-composer/use-autosize";
import { Spinner } from "@/client/ui/spinner";
import { createAssistantWorkspaceName } from "@/shared/assistant-workspace";

// Each suggestion's resolved (localized) label doubles as the literal chat
// message sent when it's clicked, so only the message id needs to be stored.
const SUGGESTION_IDS: MessageId[] = [
  "aiWorkspace.conversation.suggestion.workflow",
  "aiWorkspace.conversation.suggestion.evidence",
  "aiWorkspace.conversation.suggestion.remediation",
];

export function AssistantWorkspaceConversation({
  projectId,
  userId,
}: {
  projectId: string;
  userId: string;
}) {
  const intl = useIntl();
  const agent = useAgent({
    agent: "assistant-workspace",
    name: createAssistantWorkspaceName(projectId, userId),
  });
  // The reply and both gate messages are streamed server-side and never pass
  // through react-intl, so the reader's locale has to travel with the message.
  const { messages, sendMessage, status } = useAgentChat({
    agent,
    body: { locale: intl.locale },
  });
  const busy = status === "submitted" || status === "streaming";

  const thread = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  // The thread stays on the newest text until the reader scrolls up.
  useEffect(() => {
    const element = thread.current;
    if (element && following.current) element.scrollTop = element.scrollHeight;
  }, [messages, status]);

  function submit(message: string) {
    following.current = true;
    void sendMessage({ text: message });
  }

  return (
    <div className="flex h-[calc(100dvh-14.25rem)] min-h-[28rem] flex-col">
      <div
        ref={thread}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-6"
        aria-live="polite"
        onScroll={({ currentTarget: element }) => {
          following.current =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            48;
        }}
      >
        <div className="mx-auto flex min-h-full max-w-3xl flex-col gap-6">
          {messages.length === 0 ? (
            <EmptyConversation busy={busy} onPick={submit} />
          ) : null}
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}
          {busy ? (
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <Spinner className="size-4" label="" />
              <FormattedMessage id="aiWorkspace.conversation.preparing" />
            </div>
          ) : null}
          {status === "error" ? (
            <Alert tone="danger">
              <FormattedMessage id="aiWorkspace.conversation.connectionError" />
            </Alert>
          ) : null}
        </div>
      </div>
      <div className="px-4 pb-4 sm:px-5">
        <div className="mx-auto max-w-3xl">
          <Composer busy={busy} onSubmit={submit} />
          <p className="mt-2.5 text-center text-xs text-pretty text-muted-foreground">
            <FormattedMessage
              id="aiWorkspace.conversation.disclaimer"
              values={{
                b: (chunks) => (
                  <span className="font-medium text-foreground">{chunks}</span>
                ),
              }}
            />
          </p>
        </div>
      </div>
    </div>
  );
}

function EmptyConversation({
  busy,
  onPick,
}: {
  busy: boolean;
  onPick: (message: string) => void;
}) {
  const intl = useIntl();
  return (
    <div className="my-auto">
      <div className="text-center">
        <span
          aria-hidden
          className="mx-auto flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"
        >
          <Sparkles className="size-5" />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">
          <FormattedMessage id="aiWorkspace.conversation.emptyState.title" />
        </h2>
        <p className="mx-auto mt-1.5 max-w-xl text-sm text-pretty text-muted-foreground">
          <FormattedMessage id="aiWorkspace.conversation.emptyState.body" />
        </p>
      </div>
      <ul className="mt-7 grid gap-3 sm:grid-cols-3">
        {SUGGESTION_IDS.map((id) => {
          const suggestion = intl.formatMessage({ id });
          return (
            <li key={id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => onPick(suggestion)}
                className="group flex h-full w-full cursor-pointer items-start justify-between gap-3 rounded-xl border border-border p-3.5 text-left text-[13px] leading-relaxed transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {suggestion}
                <ArrowUpRight
                  aria-hidden
                  className="mt-0.5 size-4 flex-none text-muted-foreground transition-colors group-hover:text-foreground"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Enter sends and Shift+Enter breaks the line, as chat boxes do. */
function Composer({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (message: string) => void;
}) {
  const intl = useIntl();
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  useAutosize(field, draft, 8);
  const message = draft.trim();

  function send() {
    if (!message || busy) return;
    setDraft("");
    onSubmit(message);
  }

  return (
    <form
      className="flex items-end gap-2 rounded-2xl border border-border bg-background p-2 pl-4 shadow-xs transition-colors focus-within:border-ring/50"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label className="sr-only" htmlFor="assistant-workspace-message">
        <FormattedMessage id="aiWorkspace.conversation.composer.label" />
      </label>
      <textarea
        ref={field}
        id="assistant-workspace-message"
        className="min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground"
        placeholder={intl.formatMessage({
          id: "aiWorkspace.conversation.composer.placeholder",
        })}
        value={draft}
        rows={1}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          // An input method (Vietnamese Telex, say) uses Enter to end a word.
          if (
            event.key !== "Enter" ||
            event.shiftKey ||
            event.nativeEvent.isComposing
          ) {
            return;
          }
          event.preventDefault();
          send();
        }}
      />
      <Button
        type="submit"
        size="lg"
        icon={<ArrowUp />}
        className="rounded-xl"
        disabled={busy || !message}
        aria-label={intl.formatMessage({
          id: "aiWorkspace.conversation.composer.send",
        })}
      />
    </form>
  );
}

function ChatMessage({ message }: { message: UIMessage }) {
  const texts = message.parts.flatMap((part) =>
    part.type === "text" && part.text.trim() ? [part.text] : [],
  );
  if (texts.length === 0) return null;
  if (message.role === "user") {
    return (
      <div className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-muted px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
        {texts.map((text, index) => (
          <span key={index}>{text}</span>
        ))}
      </div>
    );
  }
  return (
    <div className="flex gap-3.5">
      <span
        aria-hidden
        className="flex size-8 flex-none items-center justify-center rounded-full border border-border text-primary"
      >
        <Sparkles className="size-4" />
      </span>
      <div className="min-w-0 flex-1 pt-1 text-sm leading-relaxed">
        {texts.map((text, index) => (
          <Markdown key={index}>{text}</Markdown>
        ))}
      </div>
    </div>
  );
}
