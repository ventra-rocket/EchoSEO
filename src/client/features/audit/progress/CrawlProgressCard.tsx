/**
 * The live face of a background crawl.
 *
 * Extracted from the audit route because it is the part that has to stay honest
 * while nothing else on the page can: the D1 row alone cannot distinguish
 * "reading a 41,505-URL sitemap" from "hung", and `pagesTotal` is the requested
 * ceiling until discovery replaces it, so a twelve-page site reported `0 / 5000`.
 * It reads the KV progress feed, which carries crawl outcomes INCLUDING failures
 * — a run 404ing its way through a site is working, and only the user can judge
 * whether the result will be worth having.
 */
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Progress } from "@/client/ui/progress";
import { Stepper } from "@/client/ui/stepper";
import { getCrawlProgress } from "@/serverFunctions/audit";
import {
  buildCrawlEta,
  extractPathname,
  HttpStatusBadge,
} from "@/client/features/audit/shared";

const CRAWL_STEPS = [
  { id: "discovery", labelId: "audit.progress.phase.discovery" },
  { id: "crawling", labelId: "audit.progress.phase.crawling" },
  { id: "lighthouse", labelId: "audit.progress.phase.lighthouse" },
  { id: "finalizing", labelId: "audit.progress.phase.finalizing" },
] as const;

export function CrawlProgressCard({
  projectId,
  auditId,
  status,
}: {
  projectId: string;
  auditId: string;
  status: {
    pagesCrawled: number;
    pagesTotal: number;
    lighthouseTotal: number;
    lighthouseCompleted: number;
    lighthouseFailed: number;
    currentPhase: string | null;
    startedAt: string;
  };
}) {
  const intl = useIntl();
  const crawlProgressQuery = useQuery({
    queryKey: ["audit-crawl-progress", projectId, auditId],
    queryFn: () => getCrawlProgress({ data: { projectId, auditId } }),
    refetchInterval: 1500,
  });

  const crawledUrls = crawlProgressQuery.data?.entries ?? [];
  const phase = crawlProgressQuery.data?.phase ?? null;
  // `pagesTotal` is `maxPages` until discovery replaces it, so before then
  // "0 / 5000" is a promise about the request, not a measurement of the site.
  const totalIsMeasured =
    status.currentPhase !== "discovery" && phase?.stage !== "discovering";

  const crawlProgress =
    totalIsMeasured && status.pagesTotal > 0
      ? Math.round((status.pagesCrawled / status.pagesTotal) * 100)
      : 0;
  const lighthouseDone = status.lighthouseCompleted + status.lighthouseFailed;
  const lighthouseProgress =
    status.lighthouseTotal > 0
      ? Math.round((lighthouseDone / status.lighthouseTotal) * 100)
      : 0;
  const isLighthousePhase = status.currentPhase === "lighthouse";
  const progress = isLighthousePhase ? lighthouseProgress : crawlProgress;
  const eta = buildCrawlEta(status);
  const heading = isLighthousePhase
    ? intl.formatMessage({ id: "audit.progress.heading.lighthouse" })
    : totalIsMeasured
      ? intl.formatMessage({ id: "audit.progress.heading.crawling" })
      : intl.formatMessage({ id: "audit.progress.heading.discovery" });

  const count = isLighthousePhase
    ? intl.formatMessage(
        { id: "audit.progress.lighthouseCount" },
        { done: lighthouseDone, total: status.lighthouseTotal },
      ) +
      (status.lighthouseFailed > 0
        ? intl.formatMessage(
            { id: "audit.progress.lighthouseFailedSuffix" },
            { failed: status.lighthouseFailed },
          )
        : "")
    : totalIsMeasured
      ? intl.formatMessage(
          { id: "audit.progress.pagesCount" },
          { crawled: status.pagesCrawled, total: status.pagesTotal },
        )
      : phase?.discoveredUrls === undefined
        ? intl.formatMessage({ id: "audit.progress.discovery.readingSitemaps" })
        : intl.formatMessage(
            { id: "audit.progress.discovery.summary" },
            {
              urlCount: phase.discoveredUrls,
              docCount: phase.sitemapDocsFetched ?? 0,
            },
          );
  const etaText = !eta
    ? null
    : eta.kind === "estimating"
      ? intl.formatMessage({ id: "audit.progress.eta.estimating" })
      : eta.kind === "eta"
        ? intl.formatMessage(
            { id: "audit.progress.eta.minutes" },
            { minutes: eta.minutes },
          )
        : intl.formatMessage(
            { id: "audit.progress.eta.seconds" },
            { seconds: eta.seconds },
          );

  // Lighthouse is a step only when this audit runs it.
  const steps = CRAWL_STEPS.filter(
    (step) =>
      step.id !== "lighthouse" ||
      isLighthousePhase ||
      status.lighthouseTotal > 0,
  );
  const currentStep = Math.max(
    steps.findIndex((step) => step.id === status.currentPhase),
    0,
  );

  return (
    <>
      <Section>
        <div className="space-y-6">
          <Stepper
            size="sm"
            aria-label={heading}
            current={currentStep}
            steps={steps.map((step) => ({
              id: step.id,
              title: intl.formatMessage({ id: step.labelId }),
            }))}
          />
          <div>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <h2 className="text-[13px] text-muted-foreground">{heading}</h2>
                <p className="mt-0.5 text-2xl font-semibold tracking-tight text-balance tabular-nums">
                  {count}
                </p>
              </div>
              {etaText ? (
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  {etaText}
                </span>
              ) : null}
            </div>
            <Progress
              className="mt-3"
              size="lg"
              aria-label={heading}
              value={progress}
              indeterminate={!isLighthousePhase && !totalIsMeasured}
              valueLabel="none"
            />
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground tabular-nums">
              {phase?.queued !== undefined && phase.visited !== undefined && (
                // The number that separates a slow crawl from a stalled one.
                <span>
                  {intl.formatMessage(
                    { id: "audit.progress.queueStatus" },
                    {
                      queued: intl.formatNumber(phase.queued),
                      visited: intl.formatNumber(phase.visited),
                    },
                  )}
                </span>
              )}
              {phase?.offeredRate !== undefined && (
                // The numbers are for anyone watching, not just the workflow
                // trace: the rate the crawl settled at, and how hard the site
                // pushed back to get there. See issue #88.
                <span>
                  {intl.formatMessage(
                    { id: "audit.progress.crawlRate" },
                    {
                      rate: intl.formatNumber(phase.offeredRate, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      }),
                    },
                  )}
                  {phase.refusedRequests
                    ? intl.formatMessage(
                        { id: "audit.progress.refusedRequestsSuffix" },
                        { count: phase.refusedRequests },
                      )
                    : ""}
                </span>
              )}
            </div>
          </div>
        </div>
      </Section>

      {crawledUrls.length > 0 && (
        <Section
          flush
          title={intl.formatMessage(
            { id: "audit.progress.crawledPagesHeading" },
            { count: crawledUrls.length },
          )}
          description={intl.formatMessage(
            { id: "audit.progress.updated" },
            {
              time: intl.formatDate(crawledUrls[0].crawledAt, {
                timeStyle: "short",
              }),
            },
          )}
        >
          <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
            {crawledUrls.map((entry) => (
              <ProgressRow
                key={`${entry.url}-${entry.crawledAt}`}
                entry={entry}
              />
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function ProgressRow({
  entry,
}: {
  entry: {
    url: string;
    statusCode: number | null;
    title: string | null;
    crawledAt: number;
  };
}) {
  return (
    <li className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
      <HttpStatusBadge code={entry.statusCode} />
      <span className="min-w-0 flex-1 truncate" title={entry.url}>
        {extractPathname(entry.url)}
      </span>
      {entry.title && (
        <span
          className="hidden max-w-xs truncate text-muted-foreground md:block"
          title={entry.title}
        >
          {entry.title}
        </span>
      )}
    </li>
  );
}
