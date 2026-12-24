import { useState } from "react";
import { Play } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { StatStrip } from "@/client/components/StatStrip";
import { AiSourceCosts } from "@/client/features/ai-search/components/AiSources";
import type { MessageId } from "@/client/i18n/messages";
import { Alert } from "@/client/ui/alert";
import { Badge, type BadgeTone } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import type {
  AiVisibilityOverview,
  AiVisibilityRunStatus,
  AiVisibilitySkipReasonValue,
} from "@/types/schemas/ai-visibility";
import { RateText } from "./resultCells";

const STATUS: Record<
  AiVisibilityRunStatus,
  { labelId: MessageId; tone: BadgeTone }
> = {
  queued: { labelId: "aiVisibility.run.status.queued", tone: "info" },
  running: { labelId: "aiVisibility.run.status.running", tone: "info" },
  completed: { labelId: "aiVisibility.run.status.completed", tone: "success" },
  partial: { labelId: "aiVisibility.run.status.partial", tone: "warning" },
  failed: { labelId: "aiVisibility.run.status.failed", tone: "danger" },
};

// Keyed by the stored skip reason string; unknown reasons show nothing.
const SKIP_IDS: Partial<Record<string, MessageId>> &
  Record<AiVisibilitySkipReasonValue, MessageId> = {
  no_prompts: "aiVisibility.run.skip.no_prompts",
  plan_required: "aiVisibility.run.skip.plan_required",
  key_missing: "aiVisibility.run.skip.key_missing",
};

/** The page's key numbers: how often the brand is named, and when it was checked. */
export function RunSummary({ overview }: { overview: AiVisibilityOverview }) {
  const intl = useIntl();
  const { latestRun, settings, results } = overview;
  const { overall } = results;
  const own = results.share.find((row) => row.own);
  const skipId = settings.lastSkipReason
    ? SKIP_IDS[settings.lastSkipReason]
    : undefined;
  const nextCheckAt = settings.scheduleEnabled ? settings.nextCheckAt : null;
  const formatDate = (iso: string) =>
    intl.formatDate(iso, { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      {skipId ? (
        <Alert tone="warning">
          <FormattedMessage id={skipId} />
        </Alert>
      ) : null}
      <StatStrip
        label={intl.formatMessage({ id: "nav.aiVisibility" })}
        stats={[
          {
            label: <FormattedMessage id="aiVisibility.results.overall" />,
            value: <RateText rate={overall} />,
            detail:
              overall.completed > 0 ? (
                <FormattedMessage
                  id="aiVisibility.results.overallHint"
                  values={{
                    mentioned: overall.mentioned,
                    completed: overall.completed,
                    runs: results.trend.length,
                  }}
                />
              ) : (
                <FormattedMessage id="aiVisibility.results.noData" />
              ),
          },
          {
            label: <FormattedMessage id="aiVisibility.results.share" />,
            value:
              own && own.sharePct !== null ? (
                intl.formatNumber(own.sharePct / 100, { style: "percent" })
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
            detail: (
              <FormattedMessage
                id="aiVisibility.results.shareCompared"
                values={{ count: settings.competitors.length }}
              />
            ),
          },
          {
            label: <FormattedMessage id="aiVisibility.run.latest" />,
            value: latestRun ? (
              <Badge
                size="lg"
                dot
                className="my-[3px] flex tracking-normal"
                tone={STATUS[latestRun.status].tone}
              >
                <FormattedMessage id={STATUS[latestRun.status].labelId} />
              </Badge>
            ) : (
              <span className="text-muted-foreground">—</span>
            ),
            detail: latestRun ? (
              <FormattedMessage
                id={
                  latestRun.trigger === "scheduled"
                    ? "aiVisibility.run.trigger.scheduled"
                    : "aiVisibility.run.trigger.manual"
                }
                values={{ date: formatDate(latestRun.createdAt) }}
              />
            ) : (
              <FormattedMessage id="aiVisibility.run.never" />
            ),
          },
          {
            label: <FormattedMessage id="aiVisibility.run.schedule" />,
            value: (
              <FormattedMessage
                id={
                  settings.scheduleEnabled
                    ? "aiVisibility.run.schedule.on"
                    : "aiVisibility.run.schedule.off"
                }
              />
            ),
            detail: nextCheckAt ? (
              <FormattedMessage
                id="aiVisibility.run.schedule.next"
                values={{ date: formatDate(nextCheckAt) }}
              />
            ) : null,
          },
        ]}
      />
    </>
  );
}

/** Starts a check, behind a dialog that says how many paid answers it asks for. */
export function RunCheckButton({
  overview,
  sources,
  isStarting,
  onRun,
}: {
  overview: AiVisibilityOverview;
  /** An engine without a source is skipped; without any, nothing can run. */
  sources: AiEngineSources;
  isStarting: boolean;
  onRun: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const { promptCount, latestRun, settings } = overview;
  const active =
    latestRun?.status === "queued" || latestRun?.status === "running";
  const engines = settings.engines.filter((engine) => sources[engine]);

  return (
    <>
      <Button
        size="lg"
        icon={<Play />}
        loading={active || isStarting}
        disabled={
          engines.length === 0 || active || isStarting || promptCount === 0
        }
        onClick={() => setConfirming(true)}
      >
        <FormattedMessage
          id={active ? "aiVisibility.run.running" : "aiVisibility.run.button"}
        />
      </Button>
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title={<FormattedMessage id="aiVisibility.confirm.title" />}
        description={
          <FormattedMessage
            id="aiVisibility.confirm.body"
            values={{
              answers: promptCount * engines.length,
              prompts: promptCount,
              engines: engines.length,
            }}
          />
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              <FormattedMessage id="aiVisibility.confirm.cancel" />
            </Button>
            <Button
              icon={<Play />}
              onClick={() => {
                setConfirming(false);
                onRun();
              }}
            >
              <FormattedMessage id="aiVisibility.confirm.run" />
            </Button>
          </>
        }
      >
        <Alert
          tone="warning"
          className="mb-2"
          title={<FormattedMessage id="aiVisibility.confirm.credits" />}
        >
          <AiSourceCosts
            engines={engines}
            sources={sources}
            prompts={promptCount}
          />
        </Alert>
      </Dialog>
    </>
  );
}
