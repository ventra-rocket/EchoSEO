import type { IntlShape } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import {
  localGridSpanKm,
  roundDistance,
  type LocalDistanceUnit,
  type LocalPointError,
  type LocalRunStatus,
  type LocalScheduleInterval,
} from "@/shared/local-seo";

export const RUN_STATUS_IDS: Record<LocalRunStatus, MessageId> = {
  queued: "localSeo.run.status.queued",
  running: "localSeo.run.status.running",
  completed: "localSeo.run.status.completed",
  partial: "localSeo.run.status.partial",
  failed: "localSeo.run.status.failed",
};

export const RUN_STATUS_BADGE: Record<LocalRunStatus, string> = {
  queued: "badge-ghost",
  running: "badge-info",
  completed: "badge-success",
  partial: "badge-warning",
  failed: "badge-error",
};

export const POINT_ERROR_IDS: Record<LocalPointError, MessageId> = {
  provider_error: "localSeo.pointError.provider_error",
  key_missing: "localSeo.pointError.key_missing",
  auth_failed: "localSeo.pointError.auth_failed",
  insufficient_credits: "localSeo.pointError.insufficient_credits",
  run_stopped: "localSeo.pointError.run_stopped",
};

/** A stored run error is a point-error code; anything else reads generic. */
export function pointErrorIdFor(value: string): MessageId | undefined {
  const ids: Record<string, MessageId | undefined> = POINT_ERROR_IDS;
  return ids[value];
}

export const SCHEDULE_IDS: Record<LocalScheduleInterval, MessageId> = {
  manual: "localSeo.schedule.manual",
  weekly: "localSeo.schedule.weekly",
  monthly: "localSeo.schedule.monthly",
};

const SKIP_REASON_IDS: Record<string, MessageId | undefined> = {
  plan_required: "localSeo.skip.plan_required",
  key_missing: "localSeo.skip.key_missing",
  no_keywords: "localSeo.skip.no_keywords",
};

export function skipReasonId(reason: string | null) {
  return reason ? SKIP_REASON_IDS[reason] : undefined;
}

export function formatDistance(
  intl: Pick<IntlShape, "formatMessage" | "formatNumber">,
  km: number,
  unit: LocalDistanceUnit,
) {
  return intl.formatMessage(
    { id: unit === "km" ? "localSeo.unit.kmValue" : "localSeo.unit.miValue" },
    { value: intl.formatNumber(roundDistance(km, unit)) },
  );
}

/** "5×5 grid · 4 km across" */
export function formatArea(
  intl: Pick<IntlShape, "formatMessage" | "formatNumber">,
  area: { gridSize: number; spacingKm: number },
  unit: LocalDistanceUnit,
) {
  return intl.formatMessage(
    { id: "localSeo.area.summary" },
    {
      size: area.gridSize,
      span: formatDistance(
        intl,
        localGridSpanKm(area.gridSize, area.spacingKm),
        unit,
      ),
    },
  );
}

export function formatUsd(
  intl: Pick<IntlShape, "formatNumber">,
  amount: number,
) {
  return intl.formatNumber(amount, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}
