import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import type { AuditResultsData } from "@/client/features/audit/results/types";
import { Alert } from "@/client/ui/alert";

/** What this report does not cover, and why. */
export function CrawlNotices({
  audit,
  throttledCount,
}: {
  audit: AuditResultsData["audit"];
  throttledCount: number;
}) {
  const { pathPrefix, excludePaths = [], maxPages } = audit.config;
  return (
    <>
      {throttledCount > 0 ? <ThrottledNotice count={throttledCount} /> : null}
      {audit.pagesCrawled >= maxPages ? (
        <TruncatedNotice limit={maxPages} startUrl={audit.startUrl} />
      ) : null}
      {pathPrefix || excludePaths.length > 0 ? (
        <ScopeNotice pathPrefix={pathPrefix} excludePaths={excludePaths} />
      ) : null}
    </>
  );
}

/** The title says what is missing; the reasons open on demand. */
function Notice({
  tone,
  title,
  children,
}: {
  tone: "warning" | "info";
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <Alert tone={tone} title={title}>
      <details>
        <summary className="w-fit cursor-pointer hover:text-foreground">
          <FormattedMessage id="audit.results.noticeDetails" />
        </summary>
        <div className="mt-1.5 max-w-3xl space-y-1.5 text-pretty">
          {children}
        </div>
      </details>
    </Alert>
  );
}

/**
 * Says out loud that part of the crawl never happened, and whose fault that is.
 *
 * Counted in SQL from the rows rather than a stored counter: the snapshot has no
 * `pages_throttled` column, and the count uses the same 429 rule as the
 * `Throttled` filter beside it, so the two can never disagree.
 */
function ThrottledNotice({ count }: { count: number }) {
  return (
    <Notice
      tone="warning"
      title={
        <FormattedMessage
          id="audit.results.throttledNotice.title"
          values={{ count }}
        />
      }
    >
      <p>
        <FormattedMessage
          id="audit.results.throttledNotice.body"
          values={{
            mono: (chunks) => <span className="font-mono">{chunks}</span>,
            em: (chunks) => <em>{chunks}</em>,
          }}
        />
      </p>
      <p>
        <FormattedMessage id="audit.results.throttledNotice.note" />
      </p>
    </Notice>
  );
}

/**
 * Says out loud that the crawl stopped at its limit.
 *
 * Without this the report is a quiet lie by omission: a 30,000-page site returns
 * a page count and no indication that most of it was never looked at, and the
 * reader concludes the site is small or the tool is thorough. Both wrong.
 *
 * It also explains the two missing checks. A partial crawl switches off
 * orphan-page and sitemap-coverage detection (`cross-page-signals.ts`), because a
 * page nothing appears to link to may simply not have been reached yet, and
 * "orphan" is an accusation worth being sure about.
 */
function TruncatedNotice({
  limit,
  startUrl,
}: {
  limit: number;
  startUrl: string;
}) {
  return (
    <Notice
      tone="warning"
      title={
        <FormattedMessage
          id="audit.results.truncatedNotice.title"
          values={{ limit }}
        />
      }
    >
      <p>
        <FormattedMessage
          id="audit.results.truncatedNotice.body"
          values={{ limit, startUrl }}
        />
      </p>
      <p>
        <FormattedMessage id="audit.results.truncatedNotice.note" />
      </p>
    </Notice>
  );
}

/** What part of the site this audit was launched to cover, when not all of it. */
function ScopeNotice({
  pathPrefix,
  excludePaths,
}: {
  pathPrefix?: string;
  excludePaths: string[];
}) {
  const excluded =
    excludePaths.length > 0 ? (
      <FormattedMessage
        id="audit.results.scopeNotice.excluded"
        values={{ paths: excludePaths.join(", ") }}
      />
    ) : null;
  return (
    <Notice
      tone="info"
      title={
        pathPrefix ? (
          <FormattedMessage
            id="audit.results.scopeNotice.subfolder"
            values={{ path: pathPrefix }}
          />
        ) : (
          excluded
        )
      }
    >
      {pathPrefix && excluded ? <p>{excluded}</p> : null}
      <p>
        <FormattedMessage id="audit.results.scopeNotice.note" />
      </p>
    </Notice>
  );
}
