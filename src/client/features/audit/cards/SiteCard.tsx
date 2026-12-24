import { Link } from "@tanstack/react-router";
import { ChevronRight, Play } from "lucide-react";
import { useIntl, type IntlShape } from "react-intl";
import { ScoreRing } from "@/client/components/ScoreRing";
import { Badge } from "@/client/ui/badge";
import { buttonClass } from "@/client/ui/button";
import type { SiteCard as SiteCardData } from "@/server/features/audit/services/SiteCardService";

/**
 * One site's crawl summary, in the shape of the dashboard card the founder asked
 * for — with Ahrefs' two estimated boxes left out rather than guessed at.
 *
 * The score is printed together with the fraction it came from. It is a defined
 * ratio (the share of crawled pages carrying no critical or high issue), not a
 * proprietary index: a reader who cannot check one number ends up not believing
 * any of them, which is what Phase 01 was about.
 *
 * A dash, never a zero, where nothing was measured. Snapshots sealed before the
 * counter columns existed carry null, and "0 broken" for a crawl that never
 * counted them is a false statement rather than an empty one.
 */
export function SiteCard({
  projectId,
  projectName,
  domain,
  card,
  isCurrent,
}: {
  projectId: string;
  projectName: string;
  domain: string | null;
  /** Null when no audit target exists yet — no audit was ever launched. */
  card: SiteCardData | null;
  isCurrent: boolean;
}) {
  const intl = useIntl();
  const crawl = card?.crawl ?? null;
  const host = card
    ? hostOf(card.origin)
    : (domain ?? intl.formatMessage({ id: "audit.cards.noDomainSet" }));

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="flex items-start justify-between gap-3 px-5 pt-4.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Link
              to="/p/$projectId/settings"
              params={{ projectId }}
              className="truncate text-[15px] font-semibold tracking-tight hover:underline"
            >
              {projectName}
            </Link>
            {isCurrent ? (
              <Badge tone="success" dot>
                {intl.formatMessage({ id: "audit.cards.currentBadge" })}
              </Badge>
            ) : null}
          </div>
          <div className="truncate text-[13px] text-muted-foreground">
            {host}
          </div>
        </div>
        {crawl ? (
          <Link
            to="/p/$projectId/audit"
            params={{ projectId }}
            className={buttonClass("secondary", "sm")}
          >
            {intl.formatMessage({ id: "audit.cards.reportLink" })}
            <ChevronRight />
          </Link>
        ) : null}
      </div>

      {crawl ? (
        <>
          <div className="space-y-4 px-5 py-4">
            <HealthBlock health={card?.health ?? null} />
            <dl className="grid grid-cols-4 items-end gap-x-4">
              <Counter
                label={intl.formatMessage({
                  id: "audit.cards.counter.crawled",
                })}
                value={crawl.crawled}
              />
              <Counter
                label={intl.formatMessage({
                  id: "audit.cards.counter.redirects",
                })}
                value={crawl.redirected}
              />
              <Counter
                label={intl.formatMessage({ id: "audit.cards.counter.broken" })}
                value={crawl.broken}
              />
              <Counter
                label={intl.formatMessage({
                  id: "audit.cards.counter.blocked",
                })}
                value={crawl.blocked}
              />
            </dl>
          </div>

          <p className="border-t border-border px-5 py-2.5 text-xs text-muted-foreground">
            {intl.formatMessage(
              { id: "audit.cards.footer" },
              { date: formatSealedAt(crawl.sealedAt, intl) },
            )}
            {crawl.noindex !== null && crawl.noindex > 0
              ? intl.formatMessage(
                  { id: "audit.cards.noindexSuffix" },
                  { count: crawl.noindex },
                )
              : null}
          </p>
        </>
      ) : (
        <EmptyState projectId={projectId} />
      )}
    </div>
  );
}

/**
 * "Blocked" is robots.txt only. `noindex` is reported in the footer instead of
 * folded in here: Ahrefs merges them, but they have different owners and
 * different fixes, so merging would send the reader to the wrong file.
 */
function Counter({ label, value }: { label: string; value: number | null }) {
  const intl = useIntl();
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className="mt-0.5 text-lg font-semibold tracking-tight tabular-nums"
        title={
          value === null
            ? intl.formatMessage({ id: "audit.cards.notMeasuredTitle" })
            : undefined
        }
      >
        {value === null ? "-" : intl.formatNumber(value)}
      </dd>
    </div>
  );
}

function HealthBlock({ health }: { health: SiteCardData["health"] }) {
  const intl = useIntl();
  if (!health) {
    // A sealed crawl whose issues were never materialized. Scoring it 100 would
    // congratulate the owner for a site nobody examined.
    return (
      <p className="text-[13px] text-muted-foreground">
        {intl.formatMessage({ id: "audit.cards.health.notAnalysed" })}
      </p>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-4">
      <ScoreRing
        size={64}
        value={health.score}
        label={intl.formatMessage(
          { id: "audit.results.health.scoreLabel" },
          { score: health.score },
        )}
      >
        <span className="text-lg font-semibold">{health.score}</span>
      </ScoreRing>
      <div className="min-w-0">
        <p className="text-[13px] text-pretty text-muted-foreground">
          {intl.formatMessage(
            { id: "audit.results.health.scoreBody" },
            { clean: health.pagesClean, crawled: health.pagesCrawled },
          )}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <Badge tone="danger" dot>
            {intl.formatMessage(
              { id: "audit.cards.health.critical" },
              { count: health.severity.critical },
            )}
          </Badge>
          <Badge tone="warning" dot>
            {intl.formatMessage(
              { id: "audit.cards.health.high" },
              { count: health.severity.high },
            )}
          </Badge>
          <Badge dot>
            {intl.formatMessage(
              { id: "audit.cards.health.low" },
              { count: health.severity.low },
            )}
          </Badge>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ projectId }: { projectId: string }) {
  const intl = useIntl();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-3 pb-4.5">
      <p className="text-[13px] text-muted-foreground">
        {intl.formatMessage({ id: "audit.cards.emptyState.body" })}
      </p>
      <Link
        to="/p/$projectId/audit"
        params={{ projectId }}
        className={buttonClass("secondary", "sm")}
      >
        <Play />
        {intl.formatMessage({ id: "audit.cards.emptyState.cta" })}
      </Link>
    </div>
  );
}

/**
 * `sealed_at` is written by D1's `current_timestamp`, which is
 * `YYYY-MM-DD HH:MM:SS` in UTC with no zone marker — parsed as-is a browser would
 * read it as local time and show a crawl in the future.
 */
function formatSealedAt(sealedAt: string, intl: IntlShape): string {
  const parsed = new Date(`${sealedAt.replace(" ", "T")}Z`);
  return Number.isNaN(parsed.getTime())
    ? sealedAt
    : intl.formatDate(parsed, { dateStyle: "medium", timeStyle: "short" });
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}
