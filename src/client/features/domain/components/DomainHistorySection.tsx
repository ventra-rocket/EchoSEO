import { Globe } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { DataforseoKeyMissingState } from "@/client/features/access-gate/DataforseoKeyMissingState";
import {
  RECENT_SEARCH_OPEN_CLASS,
  RecentSearches,
  RecentSearchLabel,
  RecentSearchRow,
} from "@/client/features/domain/components/RecentSearches";
import type { DomainHistoryItem } from "@/client/features/domain/types";
import { Empty } from "@/client/ui/empty";

type Props = {
  history: DomainHistoryItem[];
  historyLoaded: boolean;
  /** No DataForSEO key: the overview query never fired, so the empty panel must
   * not tell the user to enter the domain they already submitted. */
  seoKeyMissing: boolean;
  onRemoveHistoryItem: (timestamp: number) => void;
  onSelectHistoryItem: (item: DomainHistoryItem) => void;
};

export function DomainHistorySection({
  history,
  historyLoaded,
  seoKeyMissing,
  onRemoveHistoryItem,
  onSelectHistoryItem,
}: Props) {
  const intl = useIntl();
  if (seoKeyMissing) {
    return <DataforseoKeyMissingState />;
  }

  if (!historyLoaded) {
    return null;
  }

  if (history.length === 0) {
    return (
      <Empty
        bordered
        size="lg"
        icon={<Globe />}
        title={intl.formatMessage({ id: "domainOverview.history.emptyPrompt" })}
        description={intl.formatMessage({
          id: "domainOverview.history.emptyDescription",
        })}
      />
    );
  }

  return (
    <RecentSearches
      title={
        <FormattedMessage
          id="domainOverview.history.recentCount"
          values={{ count: history.length }}
        />
      }
    >
      {history.map((item) => (
        <RecentSearchRow
          key={item.timestamp}
          removeLabel={intl.formatMessage(
            { id: "domainOverview.history.removeAriaLabel" },
            { domain: item.domain },
          )}
          onRemove={() => onRemoveHistoryItem(item.timestamp)}
          open={
            <button
              type="button"
              className={RECENT_SEARCH_OPEN_CLASS}
              onClick={() => onSelectHistoryItem(item)}
            >
              <RecentSearchLabel
                name={item.domain}
                timestamp={item.timestamp}
                detail={
                  <FormattedMessage
                    id={
                      item.subdomains
                        ? "domainOverview.search.includeSubdomains"
                        : "domainOverview.history.rootDomainOnly"
                    }
                  />
                }
              />
            </button>
          }
        />
      ))}
    </RecentSearches>
  );
}
