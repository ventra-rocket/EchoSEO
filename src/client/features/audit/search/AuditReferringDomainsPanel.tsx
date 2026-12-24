import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { StatBody } from "@/client/components/StatStrip";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Skeleton } from "@/client/ui/skeleton";
import { cn } from "@/client/ui/lib/utils";
import {
  getAuditReferringDomains,
  getAuditReferringDomainsAccess,
  refreshAuditReferringDomains,
} from "@/serverFunctions/audit-referring-domains";
import type { AuditReferringDomainSignals } from "@/server/features/audit/services/AuditReferringDomainsService";
import { Link } from "@tanstack/react-router";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { FormattedMessage, FormattedNumber, useIntl } from "react-intl";

/**
 * Off-page referring-domain signals for this audit's target, sourced only from
 * the paid DataForSEO backlinks provider — data a crawl can never produce, so it
 * is labelled with its provider and query date and kept visually distinct from
 * the free Search Console block above it.
 *
 * The reading is stored: opening this panel never spends a credit. Only the
 * explicit "fetch" action does, and it is gated (role + plan + provider). States
 * are distinct on purpose — no snapshot yet, provider not enabled, or a real
 * reading — so an empty panel never shows a fabricated zero.
 */
export function AuditReferringDomainsPanel({
  auditId,
  projectId,
  startUrl,
}: {
  auditId: string;
  projectId: string;
  /** The audited site, for the free link lookup. */
  startUrl: string;
}) {
  const intl = useIntl();

  const queryClient = useQueryClient();
  const signalsKey = ["audit-referring-domains", projectId, auditId];

  const signals = useQuery({
    queryKey: signalsKey,
    queryFn: () => getAuditReferringDomains({ data: { projectId, auditId } }),
  });
  const access = useQuery({
    queryKey: ["audit-referring-domains-access", projectId, auditId],
    queryFn: () =>
      getAuditReferringDomainsAccess({ data: { projectId, auditId } }),
  });

  const refresh = useMutation({
    mutationFn: () =>
      refreshAuditReferringDomains({ data: { projectId, auditId } }),
    onSuccess: async (data) => {
      // Cancel an in-flight signals read first: one that started before this
      // refresh could otherwise resolve afterwards and overwrite the fresh
      // reading with the stale one.
      await queryClient.cancelQueries({ queryKey: signalsKey });
      queryClient.setQueryData(signalsKey, data);
    },
  });

  if (signals.isLoading) return <Skeleton className="h-24 rounded-2xl" />;

  if (signals.isError || !signals.data) {
    return (
      <QueryErrorAlert
        message={intl.formatMessage({ id: "audit.search.referring.loadError" })}
        onRetry={() => void signals.refetch()}
        isRetrying={signals.isFetching}
      />
    );
  }

  const data = signals.data;

  // The trigger area has four honest outcomes, kept distinct so an owner is
  // never told to "ask an owner": the access check failed (e.g. no provider key
  // configured), it is still loading, the role genuinely cannot trigger, or the
  // caller may trigger (RefreshControl then handles provider-disabled itself).
  const triggerArea = access.isError ? (
    <p className="text-sm text-pretty text-muted-foreground">
      <FormattedMessage id="audit.search.referring.accessCheckFailed" />{" "}
      {getLocalizedErrorMessage(
        intl,
        access.error,
        intl.formatMessage({ id: "audit.search.referring.tryAgainShortly" }),
      )}
    </p>
  ) : !access.data ? null : !access.data.canTrigger ? (
    <p className="text-sm text-pretty text-muted-foreground">
      <FormattedMessage id="audit.search.referring.cannotTrigger" />
    </p>
  ) : (
    <RefreshControl
      hasReading={data.state === "ready"}
      providerEnabled={access.data.providerEnabled}
      providerMessage={access.data.message}
      isPending={refresh.isPending}
      errorMessage={
        refresh.isError
          ? getLocalizedErrorMessage(
              intl,
              refresh.error,
              intl.formatMessage({
                id: "audit.search.referring.refreshError",
              }),
            )
          : null
      }
      onConfirm={() => refresh.mutate()}
    />
  );

  if (data.state === "no_snapshot") {
    return (
      <div className="space-y-3">
        <p className="text-sm text-pretty text-muted-foreground">
          <FormattedMessage id="audit.search.referring.noSnapshot" />{" "}
          <FormattedMessage
            id="linkIndex.audit.free"
            values={{
              link: (chunks) => (
                <Link
                  to="/p/$projectId/backlinks"
                  params={{ projectId }}
                  search={{ linkView: "free", target: startUrl }}
                  className="text-primary underline underline-offset-2"
                >
                  {chunks}
                </Link>
              ),
            }}
          />
        </p>
        {triggerArea}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ReadingBlock data={data} />
      <SourceLine
        provider={data.provider}
        target={data.target}
        coverage={data.coverage}
        queriedAt={data.queriedAt}
      />
      {triggerArea}
    </div>
  );
}

type ReadySignals = Extract<AuditReferringDomainSignals, { state: "ready" }>;

function ReadingBlock({ data }: { data: ReadySignals }) {
  const intl = useIntl();
  const format = (value: number | null) =>
    value === null ? "-" : intl.formatNumber(value);
  return (
    <div className="space-y-3">
      <div className="grid gap-5 sm:max-w-3xl sm:grid-cols-3">
        {[
          {
            icon: <Link2 />,
            label: intl.formatMessage({
              id: "audit.search.referring.metricDomains",
            }),
            value: format(data.referringDomains),
          },
          {
            icon: <TrendingUp />,
            label: intl.formatMessage({
              id: "audit.search.referring.metricNew",
            }),
            value: format(data.newReferringDomains),
          },
          {
            icon: <TrendingDown />,
            label: intl.formatMessage({
              id: "audit.search.referring.metricLost",
            }),
            value: format(data.lostReferringDomains),
          },
        ].map((item) => (
          <div key={item.label} className="min-w-0">
            <StatBody {...item} />
          </div>
        ))}
      </div>
      {data.trend && <TrendLine trend={data.trend} />}
    </div>
  );
}

function TrendLine({ trend }: { trend: ReadySignals["trend"] }) {
  if (!trend) return null;
  const sign = trend.delta > 0 ? "+" : "";
  return (
    <p className="text-sm">
      <span
        className={cn(
          "font-medium tabular-nums",
          trend.delta < 0 && "text-red-700 dark:text-red-300",
          trend.delta > 0 && "text-emerald-700 dark:text-emerald-300",
        )}
      >
        {sign}
        <FormattedNumber value={trend.delta} />
      </span>{" "}
      <span className="text-muted-foreground">
        <FormattedMessage
          id="audit.search.referring.trendLabel"
          values={{
            from: formatDate(trend.from),
            to: formatDate(trend.to),
          }}
        />
      </span>
    </p>
  );
}

function SourceLine({
  provider,
  target,
  coverage,
  queriedAt,
}: {
  provider: string;
  target: string;
  coverage: string;
  queriedAt: string;
}) {
  return (
    <p className="text-xs text-muted-foreground">
      <FormattedMessage
        id="audit.search.referring.sourceLine"
        values={{
          provider: providerLabel(provider),
          target,
          coverage,
          date: formatDate(queriedAt),
        }}
      />
    </p>
  );
}

/**
 * A deliberate two-step fetch. The first click arms the action and states that
 * it spends a credit; only a second, explicit confirm fires it. The button is
 * disabled while pending so one interaction can never double-charge.
 */
function RefreshControl({
  hasReading,
  providerEnabled,
  providerMessage,
  isPending,
  errorMessage,
  onConfirm,
}: {
  hasReading: boolean;
  providerEnabled: boolean;
  providerMessage: string | null;
  isPending: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
}) {
  const intl = useIntl();
  const [armed, setArmed] = useState(false);

  if (!providerEnabled) {
    return (
      <p className="text-sm text-pretty text-muted-foreground">
        {providerMessage ??
          intl.formatMessage({
            id: "audit.search.referring.providerDisabled",
          })}
      </p>
    );
  }

  const label = intl.formatMessage({
    id: hasReading
      ? "audit.search.referring.refreshLabel"
      : "audit.search.referring.fetchLabel",
  });

  return (
    <div className="space-y-3">
      {armed ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm">
            <FormattedMessage id="audit.search.referring.confirmSpend" />
          </span>
          <Button
            loading={isPending}
            onClick={() => {
              setArmed(false);
              onConfirm();
            }}
          >
            <FormattedMessage id="audit.search.referring.confirm" />
          </Button>
          <Button
            variant="ghost"
            disabled={isPending}
            onClick={() => setArmed(false)}
          >
            <FormattedMessage id="audit.search.referring.cancel" />
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          icon={<RefreshCw />}
          loading={isPending}
          onClick={() => setArmed(true)}
        >
          {intl.formatMessage(
            { id: "audit.search.referring.actionUsesCredits" },
            { label },
          )}
        </Button>
      )}
      {errorMessage && <Alert tone="danger">{errorMessage}</Alert>}
    </div>
  );
}

function providerLabel(provider: string): string {
  return provider === "dataforseo" ? "DataForSEO" : provider;
}

function formatDate(value: string): string {
  return value.slice(0, 10);
}
