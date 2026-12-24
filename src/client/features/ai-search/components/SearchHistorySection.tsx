import type { ComponentType, ReactNode } from "react";
import { History, X } from "lucide-react";
import { useIntl, FormattedMessage } from "react-intl";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";

type Props<TItem extends { timestamp: number }> = {
  history: TItem[];
  historyLoaded: boolean;
  onRemoveHistoryItem: (timestamp: number) => void;
  /**
   * Renders the clickable area of a history row. The caller is responsible
   * for wrapping `content` in a <Link> (or other clickable element) so that
   * cmd+click and right-click → "open in new tab" behave natively.
   */
  renderItemLink: (item: TItem, content: ReactNode) => ReactNode;
  /** Icon component rendered in the empty state (e.g. Sparkles, MessageSquare). */
  emptyIcon: ComponentType<{ className?: string }>;
  /** Empty-state headline copy, from the caller's own catalog. */
  emptyMessageId: MessageId;
  /**
   * Singular noun id resolved and interpolated into the "{n} recent {noun}"
   * header (e.g. "prompt", "lookup") — pluralization of the whole sentence
   * is owned by aiPromptExplorer.history.recentCount, not by this word alone.
   */
  nounId: MessageId;
  /** Item body — primary (and optional secondary) text shown in each row. */
  renderItem: (item: TItem) => ReactNode;
};

export function SearchHistorySection<TItem extends { timestamp: number }>({
  history,
  historyLoaded,
  onRemoveHistoryItem,
  renderItemLink,
  emptyIcon: EmptyIcon,
  emptyMessageId,
  nounId,
  renderItem,
}: Props<TItem>) {
  const intl = useIntl();

  if (!historyLoaded) {
    return null;
  }

  if (history.length === 0) {
    return (
      <Empty
        bordered
        icon={<EmptyIcon />}
        title={<FormattedMessage id={emptyMessageId} />}
      />
    );
  }

  return (
    <Section
      flush
      title={intl.formatMessage(
        { id: "aiPromptExplorer.history.recentCount" },
        { count: history.length, noun: intl.formatMessage({ id: nounId }) },
      )}
    >
      <ul className="divide-y divide-border">
        {history.map((item) => (
          <li
            key={item.timestamp}
            className="flex items-center gap-2 pr-3 transition-colors hover:bg-muted/50"
          >
            {renderItemLink(
              item,
              <>
                <History
                  aria-hidden
                  className="size-4 flex-none text-muted-foreground"
                />
                <div className="min-w-0 flex-1">{renderItem(item)}</div>
                <span className="flex-none text-[13px] text-muted-foreground tabular-nums">
                  {intl.formatDate(item.timestamp, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </>,
            )}
            <Button
              variant="ghost"
              size="sm"
              icon={<X />}
              onClick={() => onRemoveHistoryItem(item.timestamp)}
              aria-label={intl.formatMessage({
                id: "aiPromptExplorer.history.removeAria",
              })}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}

export const HISTORY_ITEM_LINK_CLASS =
  "flex min-w-0 flex-1 items-center gap-3.5 py-3 pl-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset";
