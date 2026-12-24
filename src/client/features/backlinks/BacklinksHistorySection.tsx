import { Link } from "@tanstack/react-router";
import { Link2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  RECENT_SEARCH_OPEN_CLASS,
  RecentSearches,
  RecentSearchLabel,
  RecentSearchRow,
} from "@/client/features/domain/components/RecentSearches";
import type { BacklinksSearchHistoryItem } from "@/client/hooks/useBacklinksSearchHistory";
import { Empty } from "@/client/ui/empty";

type Props = {
  projectId: string;
  history: BacklinksSearchHistoryItem[];
  historyLoaded: boolean;
  onRemoveHistoryItem: (timestamp: number) => void;
};

export function BacklinksHistorySection({
  projectId,
  history,
  historyLoaded,
  onRemoveHistoryItem,
}: Props) {
  const intl = useIntl();
  if (!historyLoaded) {
    return null;
  }

  if (history.length === 0) {
    return (
      <Empty
        bordered
        size="lg"
        icon={<Link2 />}
        title={intl.formatMessage({ id: "backlinksOverview.history.empty" })}
        description={intl.formatMessage({
          id: "backlinksOverview.history.emptyDescription",
        })}
      />
    );
  }

  return (
    <RecentSearches
      title={
        <FormattedMessage
          id="backlinksOverview.history.count"
          values={{ count: history.length }}
        />
      }
    >
      {history.map((item) => (
        <RecentSearchRow
          key={item.timestamp}
          removeLabel={intl.formatMessage(
            { id: "backlinksOverview.history.removeAriaLabel" },
            { target: item.target },
          )}
          onRemove={() => onRemoveHistoryItem(item.timestamp)}
          open={
            <Link
              to="/p/$projectId/backlinks"
              params={{ projectId }}
              search={(prev) => ({
                ...prev,
                target: item.target,
                scope: item.scope,
                tab: undefined,
                page: undefined,
                sort: undefined,
                order: undefined,
              })}
              replace
              className={RECENT_SEARCH_OPEN_CLASS}
            >
              <RecentSearchLabel
                name={item.target}
                timestamp={item.timestamp}
                detail={
                  <FormattedMessage
                    id={
                      item.scope === "domain"
                        ? "backlinksOverview.scope.domain"
                        : "backlinksOverview.scope.page"
                    }
                  />
                }
              />
            </Link>
          }
        />
      ))}
    </RecentSearches>
  );
}
