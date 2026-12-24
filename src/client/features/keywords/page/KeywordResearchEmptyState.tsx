import { Link } from "@tanstack/react-router";
import { FormattedMessage, type IntlShape, useIntl } from "react-intl";
import { Search, SearchX, X } from "lucide-react";
import { Section } from "@/client/components/Page";
import { DataforseoKeyMissingState } from "@/client/features/access-gate/DataforseoKeyMissingState";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import {
  DEFAULT_LOCATION_CODE,
  LOCATION_OPTIONS,
} from "@/shared/keyword-locations";
import type { KeywordResearchControllerState } from "./types";

// The slice of the controller these states actually read. Narrower than the
// whole controller on purpose: it documents the dependency, and a test can build
// this state without asserting a stub through 50 unrelated fields.
type EmptyStateController = Pick<
  KeywordResearchControllerState,
  | "hasSearched"
  | "isLoading"
  | "lastSearchError"
  | "seoKeyMissing"
  | "lastSearchKeyword"
  | "lastSearchLocationCode"
  | "history"
  | "historyLoaded"
  | "removeHistoryItem"
>;

type Props = {
  controller: EmptyStateController;
  projectId: string;
};

function formatLocationName(
  intl: IntlShape,
  locationCode: number,
  fallback: string,
): string {
  const option = LOCATION_OPTIONS.find(({ code }) => code === locationCode);
  if (!option) return fallback;
  return (
    intl.formatDisplayName(option.shortLabel, { type: "region" }) ??
    option.label
  );
}

export function KeywordResearchEmptyState({ controller, projectId }: Props) {
  const { hasSearched, isLoading, lastSearchError, seoKeyMissing } = controller;

  // Checked before "no results": with no key the provider was never asked, so it
  // cannot be quoted as having found nothing.
  if (seoKeyMissing) return <DataforseoKeyMissingState />;

  if (hasSearched && !isLoading && !lastSearchError) {
    return <NoResultsState controller={controller} />;
  }

  return <SearchHistoryState controller={controller} projectId={projectId} />;
}

function NoResultsState({ controller }: { controller: EmptyStateController }) {
  const { lastSearchKeyword, lastSearchLocationCode } = controller;
  const intl = useIntl();

  return (
    <Empty
      bordered
      role="status"
      icon={<SearchX />}
      title={
        <FormattedMessage id="keywordResearch.emptyState.noResults.heading" />
      }
      description={
        <FormattedMessage
          id="keywordResearch.emptyState.noResults.body"
          values={{
            keyword: lastSearchKeyword,
            location: formatLocationName(
              intl,
              lastSearchLocationCode,
              intl.formatMessage({
                id: "keywordResearch.emptyState.noResults.unknownLocation",
              }),
            ),
            b: (chunks) => (
              <span className="font-medium text-foreground">{chunks}</span>
            ),
          }}
        />
      }
    />
  );
}

function SearchHistoryState({
  controller,
  projectId,
}: {
  controller: EmptyStateController;
  projectId: string;
}) {
  const { history, historyLoaded, removeHistoryItem } = controller;
  const intl = useIntl();

  if (!historyLoaded) return null;
  if (history.length === 0) {
    return (
      <Empty
        bordered
        icon={<Search />}
        title={
          <FormattedMessage id="keywordResearch.emptyState.history.getStarted" />
        }
        description={
          <FormattedMessage id="keywordResearch.emptyState.history.getStartedBody" />
        }
      />
    );
  }

  return (
    <Section
      flush
      title={
        <span className="flex items-center gap-2">
          <FormattedMessage id="keywordResearch.page.recentSearches" />
          <Badge size="sm">{intl.formatNumber(history.length)}</Badge>
        </span>
      }
    >
      <ul className="divide-y divide-border">
        {history.map((item) => (
          <li
            key={item.timestamp}
            className="group flex items-center gap-1 pr-3 transition-colors focus-within:bg-muted/50 hover:bg-muted/50"
          >
            <Link
              from="/p/$projectId/keywords"
              to="/p/$projectId/keywords"
              params={{ projectId }}
              search={{
                q: item.keyword,
                loc:
                  item.locationCode === DEFAULT_LOCATION_CODE
                    ? undefined
                    : item.locationCode,
              }}
              replace
              className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-5 outline-none"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium group-focus-within:text-primary">
                  {item.keyword}
                </span>{" "}
                <span className="block truncate text-[13px] text-muted-foreground">
                  {formatLocationName(
                    intl,
                    item.locationCode,
                    item.locationName,
                  )}
                </span>
              </span>
            </Link>
            <span className="px-1 text-[13px] text-muted-foreground tabular-nums">
              {intl.formatDate(item.timestamp, {
                month: "short",
                day: "numeric",
              })}
            </span>
            <Button
              variant="ghost"
              size="sm"
              icon={<X />}
              onClick={() => removeHistoryItem(item.timestamp)}
              aria-label={intl.formatMessage(
                { id: "keywordResearch.emptyState.history.removeSearch" },
                { keyword: item.keyword },
              )}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}
