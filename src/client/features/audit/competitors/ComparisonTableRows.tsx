import type { ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Check, ChevronRight, Minus, X } from "lucide-react";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Input } from "@/client/ui/input";
import { cn } from "@/client/ui/lib/utils";
import {
  isOnOrigin,
  pathOf,
} from "@/client/features/audit/competitors/comparison-table-presentation";
import type {
  CompetitorComparison,
  CompetitorPair,
} from "@/client/features/audit/competitors/types";

/**
 * `pass` renders as a tick, `warn`/`fail` as a cross, and a rule that was never
 * measured on one side renders as a dash — never as a tick. A rule that did not
 * run and a rule that passed are different facts, and showing the first as the
 * second flatters whichever side was not measured.
 */
function Verdict({ status }: { status: string | null }) {
  const intl = useIntl();
  if (status === null) {
    return (
      <span
        className="text-muted-foreground"
        title={intl.formatMessage({
          id: "audit.competitors.table.notMeasuredTitle",
        })}
        aria-label={intl.formatMessage({
          id: "audit.competitors.table.notMeasuredLabel",
        })}
      >
        <Minus className="size-4" />
      </span>
    );
  }
  if (status === "pass") {
    return (
      <span
        className="text-emerald-600 dark:text-emerald-400"
        aria-label={intl.formatMessage({
          id: "audit.competitors.table.passesLabel",
        })}
      >
        <Check className="size-4" />
      </span>
    );
  }
  const warnOrFailsLabel = intl.formatMessage({
    id:
      status === "warn"
        ? "audit.competitors.table.warningLabel"
        : "audit.competitors.table.failsLabel",
  });
  return (
    <span
      className="text-red-600 dark:text-red-400"
      title={warnOrFailsLabel}
      aria-label={warnOrFailsLabel}
    >
      <X className="size-4" />
    </span>
  );
}

/** The eleven-rule scorecard for one pair, or a note when nothing was scored. */
function CompetitorRulesTable({ pair }: { pair: CompetitorPair }) {
  if (pair.rules === null) {
    return (
      <p className="px-5 pb-3 text-[13px] text-muted-foreground">
        <FormattedMessage
          id={
            pair.comparedAt
              ? "audit.competitors.table.notScoredForPair"
              : "audit.competitors.table.notComparedYet"
          }
        />
      </p>
    );
  }
  return (
    <div className="overflow-x-auto px-2">
      <table className="table table-sm">
        <thead>
          <tr>
            {/* The rule labels below come from the server rule catalogue, which has
              no Vietnamese translation yet. Saying so is the same disclosure the
              issue drawer and the rendered report already make — a reader must
              not be left wondering whether a screen half-translated itself. */}
            <th>
              <FormattedMessage id="audit.competitors.table.columnRule" />{" "}
              <span className="font-normal">
                <FormattedMessage id="audit.issues.detail.englishFallback" />
              </span>
            </th>
            <th className="w-16 text-center">
              <FormattedMessage id="audit.competitors.table.columnYou" />
            </th>
            <th className="w-16 text-center">
              <FormattedMessage id="audit.competitors.table.columnThem" />
            </th>
            <th />
          </tr>
        </thead>
        <tbody>
          {pair.rules.map((rule) => (
            <tr key={rule.ruleId}>
              <td className="min-w-52 text-[13px]">{rule.label}</td>
              <td className="text-center">
                <span className="inline-flex justify-center">
                  <Verdict status={rule.ours} />
                </span>
              </td>
              <td className="text-center">
                <span className="inline-flex justify-center">
                  <Verdict status={rule.theirs} />
                </span>
              </td>
              <td className="text-xs">
                {rule.weLose && (
                  <Badge tone="danger">
                    <FormattedMessage id="audit.competitors.table.behind" />
                  </Badge>
                )}
                {rule.weWin && (
                  <Badge tone="success">
                    <FormattedMessage id="audit.competitors.table.ahead" />
                  </Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A row that opens to show more below it. */
export function Disclosure({
  summary,
  children,
  className,
}: {
  summary: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={cn("group/row", className)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 flex-none text-muted-foreground transition-transform group-open/row:rotate-90 motion-reduce:transition-none"
        />
        {summary}
      </summary>
      {children}
    </details>
  );
}

/**
 * One page pair: who is ahead at a glance, and behind it the rule scorecard and
 * the hand-pairing control that lets an operator override the automatic match.
 */
export function CompetitorPairRow({
  competitor,
  pair,
  canManage,
  editing,
  draftUrl,
  busy,
  onDraftUrlChange,
  onStartEditing,
  onCancelEditing,
  onSave,
}: {
  competitor: Pick<CompetitorComparison, "competitorId" | "origin">;
  pair: CompetitorPair;
  canManage: boolean;
  editing: string | null;
  draftUrl: string;
  busy: boolean;
  onDraftUrlChange: (value: string) => void;
  onStartEditing: () => void;
  onCancelEditing: () => void;
  onSave: () => void;
}) {
  const behind = pair.rules?.filter((rule) => rule.weLose).length ?? 0;
  const ahead = pair.rules?.filter((rule) => rule.weWin).length ?? 0;
  return (
    <Disclosure
      summary={
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="flex min-w-0 flex-1 basis-52 items-baseline gap-2 text-sm">
            <span className="truncate font-medium">{pathOf(pair.ourUrl)}</span>
            <span className="text-[13px] text-muted-foreground">
              <FormattedMessage id="audit.competitors.table.vs" />
            </span>
            <span className="truncate text-muted-foreground">
              {pathOf(pair.theirUrl)}
            </span>
          </span>
          <span className="flex flex-wrap gap-1.5">
            {pair.matchSource === "manual" ? (
              <Badge>
                <FormattedMessage id="audit.competitors.table.pairedByHandBadge" />
              </Badge>
            ) : pair.matchConfidence !== null ? (
              <Badge>
                <FormattedMessage
                  id="audit.competitors.table.matchPercent"
                  values={{ percent: Math.round(pair.matchConfidence * 100) }}
                />
              </Badge>
            ) : null}
            {pair.failureReason ? (
              <Badge tone="warning">
                <FormattedMessage id="audit.competitors.table.notMeasuredLabel" />
              </Badge>
            ) : null}
            {behind > 0 ? (
              <Badge tone="danger">
                <FormattedMessage
                  id="audit.competitors.table.behindCount"
                  values={{ count: behind }}
                />
              </Badge>
            ) : null}
            {ahead > 0 ? (
              <Badge tone="success">
                <FormattedMessage
                  id="audit.competitors.table.aheadCount"
                  values={{ count: ahead }}
                />
              </Badge>
            ) : null}
          </span>
        </span>
      }
    >
      {pair.failureReason && (
        <p className="px-5 pb-1 text-[13px] text-amber-800 dark:text-amber-300">
          {pair.failureReason}
        </p>
      )}

      <CompetitorRulesTable pair={pair} />

      {canManage && (
        <div className="px-5 pt-1 pb-4">
          {editing === pair.pageId ? (
            <PairUrlForm
              origin={competitor.origin}
              draftUrl={draftUrl}
              busy={busy}
              onDraftUrlChange={onDraftUrlChange}
              onSave={onSave}
              onCancel={onCancelEditing}
            />
          ) : (
            <Button variant="secondary" size="sm" onClick={onStartEditing}>
              <FormattedMessage id="audit.competitors.table.pairDifferentPage" />
            </Button>
          )}
        </div>
      )}
    </Disclosure>
  );
}

/** One of our pages with no counterpart on the competitor's site yet. */
export function UnpairedUrlRow({
  competitor,
  ourUrl,
  editing,
  draftUrl,
  busy,
  onDraftUrlChange,
  onStartEditing,
  onCancelEditing,
  onSave,
}: {
  competitor: Pick<CompetitorComparison, "competitorId" | "origin">;
  ourUrl: string;
  editing: string | null;
  draftUrl: string;
  busy: boolean;
  onDraftUrlChange: (value: string) => void;
  onStartEditing: () => void;
  onCancelEditing: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="truncate text-[13px] sm:w-48">{pathOf(ourUrl)}</span>
      {editing === ourUrl ? (
        <PairUrlForm
          origin={competitor.origin}
          draftUrl={draftUrl}
          busy={busy}
          onDraftUrlChange={onDraftUrlChange}
          onSave={onSave}
          onCancel={onCancelEditing}
        />
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={onStartEditing}
        >
          <FormattedMessage id="audit.competitors.table.pairByHand" />
        </Button>
      )}
    </div>
  );
}

/** Names the competitor's page to compare with. */
function PairUrlForm({
  origin,
  draftUrl,
  busy,
  onDraftUrlChange,
  onSave,
  onCancel,
}: {
  origin: string;
  draftUrl: string;
  busy: boolean;
  onDraftUrlChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const intl = useIntl();
  const valid = isOnOrigin(draftUrl.trim(), origin);
  const hint = intl.formatMessage(
    { id: "audit.competitors.table.mustBeUrlOn" },
    { host: new URL(origin).host },
  );
  return (
    <form
      className="flex w-full flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && valid) onSave();
      }}
    >
      <Input
        placeholder={`${origin}/their-page`}
        aria-label={hint}
        value={draftUrl}
        disabled={busy}
        onChange={(event) => onDraftUrlChange(event.target.value)}
      />
      <div className="flex flex-none gap-2">
        <Button
          type="submit"
          disabled={busy || !valid}
          title={valid ? undefined : hint}
        >
          <FormattedMessage id="audit.competitors.table.savePairing" />
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          <FormattedMessage id="audit.competitors.table.cancel" />
        </Button>
      </div>
    </form>
  );
}
