import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, CircleHelp, RotateCw, X } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { sortBy } from "remeda";
import { Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { ScoreRing } from "@/client/components/ScoreRing";
import { searchTaskBriefQueryOptions } from "@/client/features/search-improvement/searchTaskQueries";
import type { MessageId } from "@/client/i18n/messages";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { readableUrl } from "@/client/lib/readable-url";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";
import { SkeletonText } from "@/client/ui/skeleton";
import type {
  BriefCheck,
  BriefCheckId,
  PageBrief,
} from "@/shared/search-improvement";

const CHECK_IDS: Record<BriefCheckId, { label: MessageId; fail: MessageId }> = {
  status: { label: "improve.check.status", fail: "improve.check.status.fail" },
  redirect: {
    label: "improve.check.redirect",
    fail: "improve.check.redirect.fail",
  },
  noindex: {
    label: "improve.check.noindex",
    fail: "improve.check.noindex.fail",
  },
  canonical: {
    label: "improve.check.canonical",
    fail: "improve.check.canonical.fail",
  },
  title: { label: "improve.check.title", fail: "improve.check.title.fail" },
  h1: { label: "improve.check.h1", fail: "improve.check.h1.fail" },
  description: {
    label: "improve.check.description",
    fail: "improve.check.description.fail",
  },
  body: { label: "improve.check.body", fail: "improve.check.body.fail" },
};

export function PageBriefPanel({
  projectId,
  taskId,
}: {
  projectId: string;
  taskId: string;
}) {
  const intl = useIntl();
  const brief = useQuery(searchTaskBriefQueryOptions(projectId, taskId));

  return (
    <Section
      title={intl.formatMessage({ id: "improve.brief.title" })}
      actions={
        brief.data ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<RotateCw />}
            loading={brief.isFetching}
            onClick={() => void brief.refetch()}
          >
            <FormattedMessage id="improve.brief.refresh" />
          </Button>
        ) : null
      }
    >
      {brief.isPending ? (
        <div role="status" className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">
            <FormattedMessage id="improve.brief.loading" />
          </p>
          <SkeletonText lines={6} />
        </div>
      ) : brief.isError ? (
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            brief.error,
            intl.formatMessage({ id: "common.error.default" }),
          )}
          onRetry={() => void brief.refetch()}
          isRetrying={brief.isFetching}
        />
      ) : (
        <BriefBody brief={brief.data} />
      )}
    </Section>
  );
}

function BriefBody({ brief }: { brief: PageBrief }) {
  const { page } = brief;
  return (
    <div className="space-y-6 text-sm">
      {page ? (
        <PageChecks pageUrl={brief.pageUrl} page={page} />
      ) : (
        <Alert tone="warning">
          <FormattedMessage id="improve.brief.unreachable" />
        </Alert>
      )}
      {brief.searchData === "ready" ? null : (
        <Alert tone="info">
          <FormattedMessage
            id={
              brief.searchData === "not_connected"
                ? "improve.brief.gscNotConnected"
                : "improve.brief.gscUnavailable"
            }
          />
        </Alert>
      )}
      {brief.missingQueries.length > 0 ? (
        <BriefList
          titleId="improve.brief.missing.title"
          bodyId="improve.brief.missing.body"
        >
          {brief.missingQueries.map((row) => (
            <BriefRow key={row.query} aside={<SeenNote {...row} />}>
              {row.query}
            </BriefRow>
          ))}
        </BriefList>
      ) : null}
      {brief.competingPages.length > 0 ? (
        <BriefList
          titleId="improve.brief.competing.title"
          bodyId="improve.brief.competing.body"
        >
          {brief.competingPages.map((row) => (
            <BriefRow key={row.page} aside={<SeenNote {...row} />}>
              <SafeExternalLink
                url={row.page}
                label={readableUrl(row.page)}
                className="inline-flex items-center gap-1 break-all hover:underline"
              />
            </BriefRow>
          ))}
        </BriefList>
      ) : null}
      {brief.questions.length > 0 ? (
        <BriefList
          titleId="improve.brief.questions.title"
          bodyId="improve.brief.questions.body"
        >
          {brief.questions.map((question) => (
            <BriefRow key={question}>{question}</BriefRow>
          ))}
        </BriefList>
      ) : null}
    </div>
  );
}

function PageChecks({
  pageUrl,
  page,
}: {
  pageUrl: string;
  page: NonNullable<PageBrief["page"]>;
}) {
  const intl = useIntl();
  const { checks, wordCount } = page;
  const counts = {
    passed: checks.filter((check) => check.result === "pass").length,
    total: checks.length,
  };
  // An error page is only checked for loading and redirecting.
  const hasContent = checks.some((check) => check.id === "title");
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <ScoreRing
          value={counts.passed}
          max={counts.total}
          label={intl.formatMessage({ id: "improve.brief.scoreLabel" }, counts)}
        >
          {counts.passed}/{counts.total}
        </ScoreRing>
        <div>
          <p className="text-[15px] font-semibold tracking-tight">
            <FormattedMessage id="improve.brief.passed" values={counts} />
          </p>
          {hasContent ? (
            <p className="text-[13px] text-muted-foreground">
              <FormattedMessage
                id="improve.brief.words"
                values={{ count: wordCount }}
              />
            </p>
          ) : null}
        </div>
      </div>
      {hasContent ? (
        <SearchPreview
          pageUrl={pageUrl}
          title={foundBy(checks, "title")}
          description={foundBy(checks, "description")}
        />
      ) : null}
      <ul className="divide-y divide-border">
        {sortBy(checks, (check) => RESULT_ORDER[check.result]).map((check) => (
          <CheckRow key={check.id} check={check} />
        ))}
      </ul>
    </div>
  );
}

function foundBy(checks: BriefCheck[], id: BriefCheckId): string | null {
  return checks.find((check) => check.id === id)?.found ?? null;
}

/** The page as a Google result: what a searcher reads before clicking. */
function SearchPreview({
  pageUrl,
  title,
  description,
}: {
  pageUrl: string;
  title: string | null;
  description: string | null;
}) {
  const { host, pathname } = new URL(pageUrl);
  const path = readableUrl(pathname);
  return (
    <figure>
      <figcaption className="mb-2 text-[13px] text-muted-foreground">
        <FormattedMessage id="improve.brief.preview" />
      </figcaption>
      <div className="min-w-0 rounded-xl border border-border bg-background p-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className="flex size-7 flex-none items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground uppercase"
          >
            {host.replace(/^www\./, "").slice(0, 1)}
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[13px]">{host}</span>
            <span className="truncate text-xs text-muted-foreground">
              {path}
            </span>
          </span>
        </div>
        <p
          className={cn(
            "mt-2 line-clamp-2 text-[19px] leading-snug font-medium break-words text-sky-700 dark:text-sky-300",
            !title && "italic",
          )}
        >
          {title ?? <FormattedMessage id="improve.brief.noTitle" />}
        </p>
        <p
          className={cn(
            "mt-1 line-clamp-2 leading-relaxed break-words text-muted-foreground",
            !description && "italic",
          )}
        >
          {description ?? <FormattedMessage id="improve.brief.noDescription" />}
        </p>
      </div>
    </figure>
  );
}

/** What to fix comes first. */
const RESULT_ORDER = { fail: 0, unknown: 1, pass: 2 } as const;

const RESULT_LOOK = {
  pass: {
    icon: Check,
    box: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  fail: { icon: X, box: "bg-red-500/15 text-red-700 dark:text-red-300" },
  unknown: { icon: CircleHelp, box: "bg-muted text-muted-foreground" },
} as const;

function CheckRow({ check }: { check: BriefCheck }) {
  const { id, result, found } = check;
  const { icon: Icon, box } = RESULT_LOOK[result];
  // What passed needs no detail, except the H1, which the preview does not show.
  const showsFound = result !== "pass" || id === "h1";
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-5 flex-none items-center justify-center rounded-full",
          box,
        )}
      >
        <Icon className="size-3" strokeWidth={2.5} />
      </span>
      <div className="min-w-0">
        <p className="font-medium">
          <FormattedMessage id={CHECK_IDS[id].label} />
        </p>
        {found && showsFound ? (
          <p className="text-[13px] break-words text-muted-foreground">
            {readableUrl(found)}
          </p>
        ) : result === "fail" ? (
          <p className="text-[13px] text-muted-foreground">
            <FormattedMessage id="improve.check.none" />
          </p>
        ) : null}
        {result === "pass" ? null : (
          <p className="mt-1 text-[13px] text-pretty">
            <FormattedMessage
              id={
                result === "fail"
                  ? CHECK_IDS[id].fail
                  : "improve.check.body.unknown"
              }
            />
          </p>
        )}
      </div>
    </li>
  );
}

function BriefList({
  titleId,
  bodyId,
  children,
}: {
  titleId: MessageId;
  bodyId: MessageId;
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className="font-semibold tracking-tight">
        <FormattedMessage id={titleId} />
      </h3>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        <FormattedMessage id={bodyId} />
      </p>
      <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
        {children}
      </ul>
    </div>
  );
}

function BriefRow({
  aside,
  children,
}: {
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-3.5 py-2.5">
      <span className="min-w-0 break-words">{children}</span>
      {aside}
    </li>
  );
}

function SeenNote({
  impressions,
  position,
}: {
  impressions: number;
  position: number;
}) {
  return (
    <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      <FormattedMessage
        id="improve.brief.seen"
        values={{ impressions, position }}
      />
    </span>
  );
}
