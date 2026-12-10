import { AlertTriangle } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { isProviderAuthFailureMessage } from "@/shared/provider-failure";
import { RankTrackingSearchPerformanceHint } from "./RankTrackingSearchPerformanceHint";
import type { MessageId } from "@/client/i18n/messages";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import {
  isUnsupportedLocationRunError,
  type RankTrackingSkipReason,
} from "@/shared/rank-tracking";
import type { useRankRunPolling } from "./useRankRunPolling";

// Every reason the cron can write gets its own sentence naming the way out; a
// silent skip looks identical to "nothing scheduled". Keyed on the writer's
// union so a new reason fails to compile until it has a line to show.
const SKIP_ALERT_IDS: Record<RankTrackingSkipReason, MessageId> = {
  plan_required: "rank.config.detail.planSkippedAlert",
  key_missing: "rank.config.detail.keySkippedAlert",
  no_keywords: "rank.config.detail.noKeywordsSkippedAlert",
  insufficient_credits: "rank.config.detail.creditsSkippedAlert",
};

// last_skip_reason is free-form text in the schema, so a stored value the union
// no longer covers reads as "nothing to show" rather than crashing the page.
const SKIP_ALERT_ID_BY_VALUE: Record<string, MessageId | undefined> =
  SKIP_ALERT_IDS;

/**
 * The ways a scheduled or triggered check can have gone wrong, each with its
 * own alert: a skip is a config or billing state rather than a bug and names
 * what to change, general staleness is cleaned up automatically so the alert
 * only has to say so, and an outright failure says what the user can do about
 * it — never the provider's raw error text, which reads as a crash and can
 * echo vendor internals. A failure the provider's refusal caused leaves the
 * user with zero rank data, so it also points at Search Console, a free
 * alternative worth naming. A partial run says that some keywords keep their
 * previous position.
 *
 * Extracted out of RankTrackingDomainDetail.tsx: three conditional alert
 * blocks were pushing that file's component past the line budget, and "what
 * can be wrong with the latest run" is a real seam — it doesn't share state
 * with the results card below it, only the run status feeding both.
 */
export function RankTrackingRunAlerts({
  config,
  latestRun,
  projectId,
}: {
  config: RankTrackingConfig;
  latestRun: ReturnType<typeof useRankRunPolling>;
  projectId: string;
}) {
  const skipAlertId = config.lastSkipReason
    ? SKIP_ALERT_ID_BY_VALUE[config.lastSkipReason]
    : undefined;
  return (
    <>
      {skipAlertId && (
        <div className="alert alert-warning text-sm py-2">
          <AlertTriangle className="size-4" />
          <span>
            <FormattedMessage id={skipAlertId} />
          </span>
        </div>
      )}

      {latestRun?.maybeStale && (
        <div className="alert alert-warning text-sm py-2">
          <AlertTriangle className="size-4" />
          <span>
            <FormattedMessage id="rank.config.detail.staleRunAlert" />
          </span>
        </div>
      )}

      {/* A skip already has its own friendlier alert above, so it suppresses
          this one rather than stacking two explanations of the same run. */}
      {latestRun?.status === "failed" && !skipAlertId && (
        <div className="alert alert-error text-sm py-2 items-start">
          <AlertTriangle className="size-4 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <span>
              <FormattedMessage
                id={failedRunMessageId(latestRun.errorMessage)}
              />
            </span>
            {isProviderAuthFailureMessage(latestRun.errorMessage) && (
              <RankTrackingSearchPerformanceHint projectId={projectId} />
            )}
          </div>
        </div>
      )}

      {/* A completed run only carries an error message when some keyword or
          device got no result; those rows keep their last known position. */}
      {latestRun?.status === "completed" && latestRun.errorMessage && (
        <div className="alert alert-warning text-sm py-2">
          <AlertTriangle className="size-4" />
          <span>
            <FormattedMessage id="rank.config.detail.partialCheckAlert" />
          </span>
        </div>
      )}
    </>
  );
}

function failedRunMessageId(errorMessage: string | null): MessageId {
  if (isUnsupportedLocationRunError(errorMessage)) {
    return "rank.config.detail.lastCheckFailedLocation";
  }
  if (isProviderAuthFailureMessage(errorMessage)) {
    return "rank.config.detail.lastCheckFailedProvider";
  }
  return "rank.config.detail.lastCheckFailed";
}
