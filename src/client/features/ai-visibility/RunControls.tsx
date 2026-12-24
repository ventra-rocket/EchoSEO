import { useState } from "react";
import { CalendarClock, Loader2, Play } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Modal } from "@/client/components/Modal";
import { AiSourceCosts } from "@/client/features/ai-search/components/AiSources";
import type { MessageId } from "@/client/i18n/messages";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import type {
  AiVisibilityEngineValue,
  AiVisibilityOverview,
  AiVisibilityRunStatus,
  AiVisibilitySkipReasonValue,
} from "@/types/schemas/ai-visibility";

const STATUS_IDS: Record<AiVisibilityRunStatus, MessageId> = {
  queued: "aiVisibility.run.status.queued",
  running: "aiVisibility.run.status.running",
  completed: "aiVisibility.run.status.completed",
  partial: "aiVisibility.run.status.partial",
  failed: "aiVisibility.run.status.failed",
};

const STATUS_BADGE: Record<AiVisibilityRunStatus, string> = {
  queued: "badge-info",
  running: "badge-info",
  completed: "badge-success",
  partial: "badge-warning",
  failed: "badge-error",
};

// Keyed by the stored skip reason string; unknown reasons show nothing.
const SKIP_IDS: Partial<Record<string, MessageId>> &
  Record<AiVisibilitySkipReasonValue, MessageId> = {
  no_prompts: "aiVisibility.run.skip.no_prompts",
  plan_required: "aiVisibility.run.skip.plan_required",
  key_missing: "aiVisibility.run.skip.key_missing",
};

function isRunActive(overview: AiVisibilityOverview) {
  const status = overview.latestRun?.status;
  return status === "queued" || status === "running";
}

/**
 * The Run check button (behind a credit warning naming how many paid answers
 * the run asks for) plus the latest run's status and the schedule state.
 */
export function RunControls({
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
  const intl = useIntl();
  const [confirming, setConfirming] = useState(false);
  const active = isRunActive(overview);
  const { latestRun, settings } = overview;
  const engines = settings.engines.filter((engine) => sources[engine]);
  const skipId = settings.lastSkipReason
    ? SKIP_IDS[settings.lastSkipReason]
    : undefined;
  const formatDate = (iso: string) =>
    intl.formatDate(iso, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-base-300 bg-base-100 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1 text-sm">
        <p className="flex flex-wrap items-center gap-2">
          {latestRun ? (
            <>
              <span
                className={`badge badge-sm ${STATUS_BADGE[latestRun.status]}`}
              >
                <FormattedMessage id={STATUS_IDS[latestRun.status]} />
              </span>
              <span className="text-base-content/70">
                <FormattedMessage
                  id="aiVisibility.run.latest"
                  values={{
                    status: (
                      <FormattedMessage
                        id={
                          latestRun.trigger === "scheduled"
                            ? "aiVisibility.run.trigger.scheduled"
                            : "aiVisibility.run.trigger.manual"
                        }
                      />
                    ),
                    date: formatDate(latestRun.createdAt),
                  }}
                />
              </span>
            </>
          ) : (
            <span className="text-base-content/70">
              <FormattedMessage id="aiVisibility.run.never" />
            </span>
          )}
        </p>
        <p className="flex items-center gap-1.5 text-base-content/60">
          <CalendarClock className="size-4" />
          {settings.scheduleEnabled && settings.nextCheckAt ? (
            <FormattedMessage
              id="aiVisibility.run.schedule.on"
              values={{ date: formatDate(settings.nextCheckAt) }}
            />
          ) : (
            <FormattedMessage id="aiVisibility.run.schedule.off" />
          )}
        </p>
        {skipId ? (
          <p className="text-warning">
            <FormattedMessage id={skipId} />
          </p>
        ) : null}
      </div>
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <button
          type="button"
          className="btn btn-primary btn-sm gap-2"
          disabled={
            engines.length === 0 ||
            active ||
            isStarting ||
            overview.promptCount === 0
          }
          onClick={() => setConfirming(true)}
        >
          {active || isStarting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Play className="size-4" />
          )}
          <FormattedMessage
            id={active ? "aiVisibility.run.running" : "aiVisibility.run.button"}
          />
        </button>
        {overview.promptCount === 0 ? (
          <span className="text-xs text-base-content/60">
            <FormattedMessage id="aiVisibility.run.needsPrompts" />
          </span>
        ) : null}
      </div>
      {confirming ? (
        <RunConfirmModal
          prompts={overview.promptCount}
          engines={engines}
          sources={sources}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            onRun();
          }}
        />
      ) : null}
    </div>
  );
}

function RunConfirmModal({
  prompts,
  engines,
  sources,
  onCancel,
  onConfirm,
}: {
  prompts: number;
  engines: AiVisibilityEngineValue[];
  sources: AiEngineSources;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      maxWidth="max-w-md"
      onClose={onCancel}
      labelledBy="ai-visibility-confirm-title"
    >
      <h3 id="ai-visibility-confirm-title" className="text-lg font-semibold">
        <FormattedMessage id="aiVisibility.confirm.title" />
      </h3>
      <p className="text-sm">
        <FormattedMessage
          id="aiVisibility.confirm.body"
          values={{
            answers: prompts * engines.length,
            prompts,
            engines: engines.length,
          }}
        />
      </p>
      <div className="space-y-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
        <p>
          <FormattedMessage id="aiVisibility.confirm.credits" />
        </p>
        <AiSourceCosts engines={engines} sources={sources} prompts={prompts} />
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onCancel}
        >
          <FormattedMessage id="aiVisibility.confirm.cancel" />
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onConfirm}
        >
          <FormattedMessage id="aiVisibility.confirm.run" />
        </button>
      </div>
    </Modal>
  );
}
