import { Link } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  Sparkles,
} from "lucide-react";
import { Section } from "@/client/components/Page";
import { Badge } from "@/client/ui/badge";
import { Button, buttonClass } from "@/client/ui/button";
import { cn } from "@/client/ui/lib/utils";
import type {
  CommandCenterView,
  IssuesView,
  NextActionView,
} from "./command-center-view-model";
import { ACTION_MESSAGE_IDS, ActionLink } from "./CommandCenterActionLink";

export function NextActionCard({
  nextAction,
  projectId,
  criticalCount,
  highCount,
  onRetry,
}: {
  nextAction: NextActionView;
  projectId: string;
  criticalCount: number;
  highCount: number;
  onRetry: () => void;
}) {
  const intl = useIntl();

  if (nextAction.state === "complete") {
    return (
      <ActionPanel
        icon={<CheckCircle2 />}
        tone="success"
        title={intl.formatMessage({
          id: "commandCenter.nextAction.completeTitle",
        })}
        body={intl.formatMessage({
          id: "commandCenter.nextAction.completeBody",
        })}
      />
    );
  }

  if (nextAction.state === "incomplete") {
    return (
      <ActionPanel
        role="status"
        icon={<AlertTriangle />}
        tone="warning"
        title={intl.formatMessage({
          id: "commandCenter.nextAction.incompleteTitle",
        })}
        body={intl.formatMessage({
          id: "commandCenter.nextAction.incompleteBody",
        })}
        action={
          <Button variant="secondary" size="lg" onClick={onRetry}>
            {intl.formatMessage({ id: "commandCenter.retry" })}
          </Button>
        }
      />
    );
  }

  const { primary, secondary } = nextAction;
  return (
    <ActionPanel
      icon={<Sparkles />}
      tone="primary"
      eyebrow={intl.formatMessage({ id: "commandCenter.nextAction.eyebrow" })}
      title={intl.formatMessage({ id: ACTION_MESSAGE_IDS[primary.id].title })}
      body={intl.formatMessage(
        { id: ACTION_MESSAGE_IDS[primary.id].body },
        { critical: criticalCount, high: highCount },
      )}
      action={<ActionLink action={primary} projectId={projectId} primary />}
    >
      {secondary.length > 0 ? (
        <div className="flex flex-wrap gap-2 border-t border-border bg-muted/30 px-5 py-3">
          {secondary.map((action) => (
            <ActionLink key={action.id} action={action} projectId={projectId} />
          ))}
        </div>
      ) : null}
    </ActionPanel>
  );
}

const PANEL_TONES = {
  primary: "bg-primary/12 text-primary",
  success: "bg-success/12 text-success",
  warning: "bg-warning/12 text-warning",
} as const;

function ActionPanel({
  icon,
  tone,
  eyebrow,
  title,
  body,
  action,
  role,
  children,
}: {
  icon: ReactNode;
  tone: keyof typeof PANEL_TONES;
  eyebrow?: string;
  title: string;
  body: string;
  action?: ReactNode;
  role?: "status";
  children?: ReactNode;
}) {
  return (
    <section
      role={role}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span
          aria-hidden
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5",
            PANEL_TONES[tone],
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="text-[13px] text-muted-foreground">{eyebrow}</p>
          ) : null}
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
            {body}
          </p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function DataHealthCard({
  view,
  projectId,
}: {
  view: CommandCenterView;
  projectId: string;
}) {
  const intl = useIntl();

  const gscValue =
    view.gsc.state === "unavailable"
      ? intl.formatMessage({ id: "commandCenter.value.unavailable" })
      : view.gsc.state === "connected"
        ? intl.formatMessage({ id: "commandCenter.health.connected" })
        : intl.formatMessage({ id: "commandCenter.health.notConnected" });

  const auditValue = (() => {
    const progress = view.auditProgress;
    switch (progress.state) {
      case "unavailable":
        return intl.formatMessage({ id: "commandCenter.value.unavailable" });
      case "none":
        return intl.formatMessage({ id: "commandCenter.value.noAudit" });
      case "queued":
        return intl.formatMessage({ id: "commandCenter.health.auditQueued" });
      case "completed":
        return intl.formatMessage(
          { id: "commandCenter.health.auditCompleted" },
          { crawled: progress.pagesCrawled, total: progress.pagesTotal },
        );
      case "running":
        return intl.formatMessage(
          { id: "commandCenter.health.auditRunning" },
          { crawled: progress.pagesCrawled, total: progress.pagesTotal },
        );
      case "failed":
        return intl.formatMessage(
          { id: "commandCenter.health.auditFailed" },
          { crawled: progress.pagesCrawled, total: progress.pagesTotal },
        );
    }
  })();

  const rankValue = (() => {
    const rank = view.rank;
    if (rank.state === "unavailable") {
      return intl.formatMessage({ id: "commandCenter.value.unavailable" });
    }
    if (rank.state === "not-configured") {
      return intl.formatMessage({ id: "commandCenter.value.notConfigured" });
    }
    return intl.formatMessage(
      { id: "commandCenter.health.rankSummary" },
      { keywords: rank.keywordCount, trackers: rank.trackerCount },
    );
  })();

  return (
    <Section
      flush
      title={intl.formatMessage({ id: "commandCenter.health.title" })}
    >
      <div className="divide-y divide-border">
        <HealthRow
          label={intl.formatMessage({
            id: "commandCenter.health.searchConsole",
          })}
          value={gscValue}
          ok={view.gsc.state === "connected"}
          to="/p/$projectId/search-performance"
          projectId={projectId}
        />
        <HealthRow
          label={intl.formatMessage({ id: "commandCenter.health.siteAudit" })}
          value={auditValue}
          ok={view.auditProgress.state === "completed"}
          to="/p/$projectId/audit"
          projectId={projectId}
        />
        <HealthRow
          label={intl.formatMessage({
            id: "commandCenter.health.rankTracking",
          })}
          value={rankValue}
          ok={
            view.rank.state !== "unavailable" &&
            view.rank.state !== "not-configured"
          }
          to="/p/$projectId/rank-tracking"
          projectId={projectId}
        />
      </div>
    </Section>
  );
}

export function PriorityQueue({
  issues,
  projectId,
}: {
  issues: IssuesView;
  projectId: string;
}) {
  const intl = useIntl();

  return (
    <Section
      title={intl.formatMessage({ id: "commandCenter.priority.heading" })}
      description={intl.formatMessage({ id: "commandCenter.priority.eyebrow" })}
      actions={
        <Link
          to="/p/$projectId/audit"
          params={{ projectId }}
          className={buttonClass("secondary", "sm")}
        >
          {intl.formatMessage({ id: "commandCenter.priority.openAudit" })}
        </Link>
      }
    >
      <PriorityBody issues={issues} />
    </Section>
  );
}

function PriorityBody({ issues }: { issues: IssuesView }) {
  const intl = useIntl();

  if (issues.state === "unavailable") {
    return (
      <div className="alert alert-error text-sm" role="alert">
        <CircleAlert className="size-5" aria-hidden="true" />
        <span>
          {intl.formatMessage({ id: "commandCenter.priority.unavailable" })}
        </span>
      </div>
    );
  }

  if (issues.state === "no-audit") {
    return (
      <p className="text-sm text-muted-foreground">
        {intl.formatMessage({ id: "commandCenter.priority.runAudit" })}
      </p>
    );
  }

  if (issues.state === "materializing") {
    return (
      <p className="text-sm text-muted-foreground">
        {intl.formatMessage({ id: "commandCenter.priority.materializing" })}
      </p>
    );
  }

  if (issues.priorityCount === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {intl.formatMessage({ id: "commandCenter.priority.clean" })}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <PriorityRow
        label={intl.formatMessage({ id: "commandCenter.priority.critical" })}
        value={issues.criticalCount}
        tone="danger"
      />
      <PriorityRow
        label={intl.formatMessage({ id: "commandCenter.priority.high" })}
        value={issues.highCount}
        tone="warning"
      />
      <p className="signal-meta">
        {intl.formatMessage({ id: "commandCenter.priority.source" })}
      </p>
      {issues.fromDifferentAudit ? (
        <p className="signal-meta">
          {intl.formatMessage({
            id: "commandCenter.priority.fromLastCompleted",
          })}
        </p>
      ) : null}
    </div>
  );
}

function PriorityRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "danger" | "warning";
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-3 text-sm">
      <span>{label}</span>
      <Badge tone={tone} className="tabular-nums">
        {value}
      </Badge>
    </div>
  );
}

function HealthRow({
  label,
  value,
  ok,
  to,
  projectId,
}: {
  label: string;
  value: string;
  ok: boolean;
  to:
    | "/p/$projectId/search-performance"
    | "/p/$projectId/audit"
    | "/p/$projectId/rank-tracking";
  projectId: string;
}) {
  return (
    <Link
      to={to}
      params={{ projectId }}
      className="flex min-h-12 items-center justify-between gap-3 px-5 py-2.5 text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
    >
      <span>{label}</span>
      <Badge tone={ok ? "success" : "neutral"} dot={ok}>
        {value}
      </Badge>
    </Link>
  );
}
