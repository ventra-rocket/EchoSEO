import { useState, type ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { formatUrlForDisplay } from "@/client/components/table/url";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";

/**
 * A web-search answer can cite 25 pages, and a list that is always open buries
 * the answers beside it.
 */
const COLLAPSED_COUNT = 3;

/** The pages an answer cites, numbered in the order it cites them. */
export function SourceList({
  heading,
  sources,
}: {
  heading: ReactNode;
  sources: {
    url: string;
    title: string | null;
    domain: string | null;
    /** Marks the reader's own page. */
    badge?: string | null;
  }[];
}) {
  const intl = useIntl();
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? sources : sources.slice(0, COLLAPSED_COUNT);
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium">{heading}</p>
      <ol className="space-y-1.5">
        {visible.map((source, index) => (
          <li
            key={`${source.url}-${index}`}
            className="flex items-start gap-2.5 text-[13px]"
          >
            <span
              aria-hidden
              className="mt-px flex h-5 min-w-5 flex-none items-center justify-center rounded-md bg-muted px-1 text-[11px] font-medium text-muted-foreground tabular-nums"
            >
              {intl.formatNumber(index + 1)}
            </span>
            <span className="min-w-0">
              <SafeExternalLink
                url={source.url}
                label={source.title || formatUrlForDisplay(source.url)}
                className="inline-flex max-w-full items-center gap-1 break-words underline-offset-2 hover:underline"
              />
              {source.title && source.domain ? (
                <span className="block truncate text-xs text-muted-foreground">
                  {source.domain}
                </span>
              ) : null}
            </span>
            {source.badge ? (
              <Badge size="sm" tone="success" className="mt-px">
                {source.badge}
              </Badge>
            ) : null}
          </li>
        ))}
      </ol>
      {sources.length > COLLAPSED_COUNT ? (
        <Button
          variant="quiet"
          size="sm"
          className="mt-2"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? (
            <FormattedMessage id="aiPromptExplorer.results.citationsShowLess" />
          ) : (
            <FormattedMessage
              id="aiPromptExplorer.results.citationsShowMore"
              values={{ count: sources.length - visible.length }}
            />
          )}
        </Button>
      ) : null}
    </div>
  );
}
