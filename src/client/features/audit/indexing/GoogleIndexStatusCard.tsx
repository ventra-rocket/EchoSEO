import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Button } from "@/client/ui/button";
import { Input } from "@/client/ui/input";
import { getAuditIndexStatus, inspectAuditUrl } from "@/serverFunctions/audit";

/**
 * Google index-status for an audit's pages plus honest Search Console deep links.
 * Everything here is read-only: inspection reports Google's current verdict, and
 * indexing/sitemap changes are manual Search Console actions reached by link —
 * there is no "submit to Google" button, because the grant is read-only and that
 * would misrepresent what happens. The inspect control is shown only to roles
 * that may investigate (`canInspect`); the context is readable by any member.
 */
export function GoogleIndexStatusCard({
  projectId,
  auditId,
  canInspect,
}: {
  projectId: string;
  auditId: string;
  canInspect: boolean;
}) {
  const contextQuery = useQuery({
    queryKey: ["audit-index-status", projectId, auditId],
    queryFn: () => getAuditIndexStatus({ data: { projectId, auditId } }),
  });

  const context = contextQuery.data;
  if (!context) return null;

  return (
    <Section
      title={<FormattedMessage id="audit.indexing.heading" />}
      description={<FormattedMessage id="audit.indexing.description" />}
    >
      {context.state === "not_connected" && (
        <p className="text-sm text-muted-foreground">
          <FormattedMessage id="audit.indexing.notConnected" />
        </p>
      )}

      {context.state === "property_mismatch" && (
        <p className="text-sm text-muted-foreground">
          <FormattedMessage
            id="audit.indexing.propertyMismatch"
            values={{
              property: context.property,
              mono: (chunks) => <span className="font-mono">{chunks}</span>,
            }}
          />
        </p>
      )}

      {context.state === "ready" && (
        <ReadyBody
          projectId={projectId}
          auditId={auditId}
          canInspect={canInspect}
          property={context.property}
          sitemapsDeepLink={context.sitemapsDeepLink}
          startUrl={context.startUrl}
          missingFromSitemapCount={context.missingFromSitemapCount}
        />
      )}
    </Section>
  );
}

function ReadyBody({
  projectId,
  auditId,
  canInspect,
  property,
  sitemapsDeepLink,
  startUrl,
  missingFromSitemapCount,
}: {
  projectId: string;
  auditId: string;
  canInspect: boolean;
  property: string;
  sitemapsDeepLink: string;
  startUrl: string;
  missingFromSitemapCount: number;
}) {
  const intl = useIntl();
  const [url, setUrl] = useState(startUrl);

  const inspect = useMutation({
    mutationFn: (target: string) =>
      inspectAuditUrl({ data: { projectId, auditId, url: target } }),
  });

  const result = inspect.data;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        <FormattedMessage
          id="audit.indexing.propertyLabel"
          values={{
            property,
            mono: (chunks) => <span className="font-mono">{chunks}</span>,
          }}
        />
      </p>

      {canInspect && (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = url.trim();
            if (trimmed) inspect.mutate(trimmed);
          }}
        >
          <Input
            type="url"
            value={url}
            onChange={(event) => setUrl(event.currentTarget.value)}
            aria-label={intl.formatMessage({
              id: "audit.indexing.urlInputLabel",
            })}
          />
          <Button
            type="submit"
            variant="secondary"
            icon={<Search />}
            loading={inspect.isPending}
          >
            <FormattedMessage id="audit.indexing.checkButton" />
          </Button>
        </form>
      )}

      {inspect.isError && (
        <p className="text-[13px] text-red-700 dark:text-red-300">
          <FormattedMessage id="audit.indexing.inspectError" />
        </p>
      )}

      {result && <InspectionResult result={result} />}

      <div className="flex flex-wrap items-center gap-3 text-[13px]">
        <a
          className="text-primary underline underline-offset-2 inline-flex items-center gap-1"
          href={sitemapsDeepLink}
          target="_blank"
          rel="noreferrer"
        >
          <FormattedMessage id="audit.indexing.manageSitemaps" />
          <ExternalLink className="size-3.5" />
        </a>
        {missingFromSitemapCount > 0 && (
          <span className="text-xs text-muted-foreground">
            <FormattedMessage
              id="audit.indexing.missingFromSitemap"
              values={{ count: missingFromSitemapCount }}
            />
          </span>
        )}
      </div>
    </div>
  );
}

function InspectionResult({
  result,
}: {
  result: Awaited<ReturnType<typeof inspectAuditUrl>>;
}) {
  const intl = useIntl();

  if (result.state === "invalid_url") {
    return (
      <p className="text-[13px] text-amber-800 dark:text-amber-300">
        <FormattedMessage id="audit.indexing.invalidUrl" />
      </p>
    );
  }
  if (result.state === "not_connected") {
    return (
      <p className="text-[13px] text-amber-800 dark:text-amber-300">
        <FormattedMessage id="audit.indexing.inspectNotConnected" />
      </p>
    );
  }
  if (result.state === "property_mismatch") {
    return (
      <p className="text-[13px] text-amber-800 dark:text-amber-300">
        <FormattedMessage id="audit.indexing.inspectPropertyMismatch" />
      </p>
    );
  }
  if (result.state === "inspect_failed") {
    return (
      <p className="text-[13px] text-amber-800 dark:text-amber-300">
        <FormattedMessage id="audit.indexing.inspectFailed" />
      </p>
    );
  }

  const { inspection } = result;
  return (
    <div className="rounded-xl bg-muted/50 p-3.5 text-[13px]">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <Row
          label={intl.formatMessage({ id: "audit.indexing.rowCoverage" })}
          value={inspection.coverageState}
        />
        <Row
          label={intl.formatMessage({ id: "audit.indexing.rowVerdict" })}
          value={inspection.verdict}
        />
        <Row
          label={intl.formatMessage({ id: "audit.indexing.rowIndexing" })}
          value={inspection.indexingState}
        />
        <Row
          label={intl.formatMessage({ id: "audit.indexing.rowLastCrawl" })}
          value={inspection.lastCrawlTime}
        />
      </dl>
      {inspection.inspectionResultLink && (
        <a
          className="text-primary underline underline-offset-2 mt-2 inline-flex items-center gap-1 text-xs"
          href={inspection.inspectionResultLink}
          target="_blank"
          rel="noreferrer"
        >
          <FormattedMessage id="audit.indexing.openInSearchConsole" />
          <ExternalLink className="size-3.5" />
        </a>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate" title={value ?? undefined}>
        {value ?? "-"}
      </dd>
    </>
  );
}
