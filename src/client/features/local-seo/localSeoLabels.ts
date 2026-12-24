import type { IntlShape } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import type { BadgeTone } from "@/client/ui/badge";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import {
  localGridSpanKm,
  roundDistance,
  type LocalDistanceUnit,
  type LocalPointError,
  type LocalRankSource,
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

export const RUN_STATUS_TONE: Record<LocalRunStatus, BadgeTone> = {
  queued: "neutral",
  running: "info",
  completed: "success",
  partial: "warning",
  failed: "danger",
};

const POINT_ERROR_IDS: Record<LocalPointError, MessageId> = {
  provider_error: "localSeo.pointError.provider_error",
  key_missing: "localSeo.pointError.key_missing",
  auth_failed: "localSeo.pointError.auth_failed",
  insufficient_credits: "localSeo.pointError.insufficient_credits",
  cid_missing: "localSeo.pointError.cid_missing",
  run_stopped: "localSeo.pointError.run_stopped",
};

const BRIGHTDATA_ERROR_IDS: Partial<Record<LocalPointError, MessageId>> = {
  key_missing: "localSeo.pointError.brightdata.key_missing",
  auth_failed: "localSeo.pointError.brightdata.auth_failed",
  insufficient_credits: "localSeo.pointError.brightdata.insufficient_credits",
};

export const SOURCE_IDS: Record<LocalRankSource, MessageId> = {
  brightdata: "localSeo.source.brightdata",
  dataforseo: "localSeo.source.dataforseo",
};

/** A stored run or point error in words; an unknown code reads generic. */
export function pointErrorId(
  value: string | null,
  source: LocalRankSource,
): MessageId {
  const ids: Record<string, MessageId | undefined> =
    source === "brightdata"
      ? { ...POINT_ERROR_IDS, ...BRIGHTDATA_ERROR_IDS }
      : POINT_ERROR_IDS;
  return ids[value ?? "provider_error"] ?? POINT_ERROR_IDS.provider_error;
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
  // Hosted workspaces cannot set server keys, so only DataForSEO is named.
  if (reason === "key_missing" && !isHostedClientAuthMode()) {
    return "localSeo.skip.source_missing" satisfies MessageId;
  }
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
