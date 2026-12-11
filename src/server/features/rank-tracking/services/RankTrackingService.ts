import { env } from "cloudflare:workers";
import type { BillingCustomerContext } from "@/server/billing/subscription";
import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import { AppError } from "@/server/lib/errors";
import type {
  RankCheckScheduleTime,
  RankTrackingConfig,
  RankCheckTriggerResult,
} from "@/types/schemas/rank-tracking";
import {
  beginRankCheckRun,
  reconcileActiveRankCheckRun,
} from "./rankCheckRunGuards";
import {
  getValidatedConfig,
  RankTrackingKeywordService,
} from "./RankTrackingKeywordService";
import { scheduleForNewConfig, scheduleForUpdate } from "./configSchedule";
import {
  isScheduledRankTrackingInterval,
  MAX_CONFIGS_PER_PROJECT,
} from "@/shared/rank-tracking";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

async function createConfig(input: {
  projectId: string;
  domain: string;
  locationCode?: number;
  languageCode?: string;
  devices?: RankTrackingConfig["devices"];
  serpDepth: number;
  scheduleInterval?: RankTrackingConfig["scheduleInterval"];
  scheduleTime?: RankCheckScheduleTime;
  /** Start with this tracker's keywords: adding a location for a domain. */
  copyKeywordsFromConfigId?: string;
}) {
  const normalizedDomain = normalizeDomain(input.domain);

  const locationCode = input.locationCode ?? 2840;
  const languageCode = input.languageCode ?? "en";
  const schedule = scheduleForNewConfig(
    input.scheduleInterval ?? "weekly",
    input.scheduleTime,
  );

  const existing = await RankTrackingRepository.getConfigByProjectDomainMarket(
    input.projectId,
    normalizedDomain,
    locationCode,
    languageCode,
  );
  // Archiving a domain only flips isActive to false, so the
  // (project, domain, country, language) row survives and the unique index
  // would reject a plain insert. Re-adding an archived domain therefore
  // reactivates that row — keeping its keyword and ranking history — with the
  // freshly chosen settings. Only an already-active row is a genuine duplicate.
  // Another language for the same domain and country is a separate tracker.
  if (existing?.isActive) {
    throw new AppError(
      "RANK_TRACKER_EXISTS",
      "This domain + country + language combination is already being tracked",
    );
  }

  // Checked before the reactivation below, not just before the insert:
  // getConfigsForProject counts active configs only, so archiving and re-adding
  // domains would otherwise walk a project past the active-config cap.
  const allConfigs = await RankTrackingRepository.getConfigsForProject(
    input.projectId,
  );
  if (allConfigs.length >= MAX_CONFIGS_PER_PROJECT) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Maximum ${MAX_CONFIGS_PER_PROJECT} tracked domains per project`,
    );
  }

  const configId = existing?.id ?? crypto.randomUUID();
  // Prepared before anything is written, so a refused source (another
  // project's tracker) leaves no half-made tracker behind.
  const copied = input.copyKeywordsFromConfigId
    ? await RankTrackingKeywordService.prepareCopiedKeywords({
        sourceConfigId: input.copyKeywordsFromConfigId,
        projectId: input.projectId,
        targetConfigId: configId,
        targetLanguageCode: languageCode,
        existingTargetKeywords: existing
          ? await RankTrackingRepository.getKeywordsForConfig(existing.id)
          : [],
      })
    : { rows: [], notCopied: 0 };
  const result = {
    configId,
    copiedKeywords: copied.rows.length,
    keywordsNotCopied: copied.notCopied,
  };

  if (existing) {
    const updates = {
      isActive: true,
      devices: input.devices ?? "both",
      serpDepth: input.serpDepth,
      ...schedule,
      // A reactivated config lands disarmed, exactly like a freshly created one:
      // the create path never sets scheduledEnabled, so inheriting a stale `true`
      // from before it was archived would resume unattended spending on the
      // organization's own key without anyone opting in again.
      scheduledEnabled: false,
      // Drop any skip reason recorded before archiving so the re-added domain
      // doesn't surface an outdated warning.
      lastSkipReason: null,
    } as const;
    await RankTrackingRepository.reactivateConfigWithKeywords(
      existing.id,
      input.projectId,
      updates,
      copied.rows,
    );
    return result;
  }

  await RankTrackingRepository.createConfigWithKeywords(
    {
      id: configId,
      projectId: input.projectId,
      domain: normalizedDomain,
      locationCode,
      languageCode,
      devices: input.devices ?? "both",
      serpDepth: input.serpDepth,
      ...schedule,
    },
    copied.rows,
  );
  return result;
}

async function updateConfig(
  configId: string,
  projectId: string,
  input: {
    domain?: string;
    locationCode?: number;
    languageCode?: string;
    devices?: RankTrackingConfig["devices"];
    serpDepth?: number;
    scheduleInterval?: RankTrackingConfig["scheduleInterval"];
    scheduleTime?: RankCheckScheduleTime;
    isActive?: boolean;
    scheduledEnabled?: boolean;
  },
) {
  const existing = await getValidatedConfig(configId, projectId);

  // A tracker's history belongs to one country and language: switching them
  // would chart one market's positions straight into another's. Resending the
  // current values is fine; tracking elsewhere means adding a location.
  if (
    (input.locationCode !== undefined &&
      input.locationCode !== existing.locationCode) ||
    (input.languageCode !== undefined &&
      input.languageCode !== existing.languageCode)
  ) {
    throw new AppError(
      "RANK_TRACKER_MARKET_LOCKED",
      "Country and language can't be changed on an existing tracker. Add a location to track another market.",
    );
  }

  const updates: Partial<RankTrackingConfig> = {};

  if (input.domain !== undefined) {
    const domain = normalizeDomain(input.domain);
    if (domain !== existing.domain) {
      const clash = await RankTrackingRepository.getConfigByProjectDomainMarket(
        projectId,
        domain,
        existing.locationCode,
        existing.languageCode,
      );
      if (clash) {
        throw new AppError(
          "RANK_TRACKER_EXISTS",
          "This domain + country + language combination is already being tracked",
        );
      }
    }
    updates.domain = domain;
  }
  if (input.devices !== undefined) updates.devices = input.devices;
  if (input.serpDepth !== undefined) updates.serpDepth = input.serpDepth;
  if (input.isActive !== undefined) updates.isActive = input.isActive;
  if (input.scheduledEnabled !== undefined)
    updates.scheduledEnabled = input.scheduledEnabled;

  const schedule = scheduleForUpdate(
    existing,
    input.scheduleInterval,
    input.scheduleTime,
  );
  if (schedule) Object.assign(updates, schedule);

  const effectiveInterval =
    updates.scheduleInterval ?? existing.scheduleInterval;
  if (!isScheduledRankTrackingInterval(effectiveInterval)) {
    // A manual config has no schedule for the cron to follow, so the opt-in
    // retires with the interval. A flag left on would let a later switch back
    // to an interval resume unattended spending on the organization's own key
    // without anyone opting in again; opting in a manual config stores a flag
    // the cron can never honour.
    updates.nextCheckAt = null;
    if (updates.scheduledEnabled !== undefined || existing.scheduledEnabled) {
      updates.scheduledEnabled = false;
    }
  }

  await RankTrackingRepository.updateConfig(configId, projectId, updates);
}

// ---------------------------------------------------------------------------
// Trigger a manual check
// ---------------------------------------------------------------------------

async function triggerCheck(input: {
  configId: string;
  projectId: string;
  billingCustomer: BillingCustomerContext;
  keywordIds?: string[];
}): Promise<RankCheckTriggerResult> {
  const config = await getValidatedConfig(input.configId, input.projectId);

  const keywords = await RankTrackingRepository.getKeywordsForConfig(config.id);
  if (keywords.length === 0) {
    throw new AppError(
      "INTERNAL_ERROR",
      "No keywords to track. Add keywords to this domain first.",
    );
  }

  return beginRankCheckRun({
    workflow: env.RANK_CHECK_WORKFLOW,
    config,
    projectId: input.projectId,
    billingCustomer: {
      userId: input.billingCustomer.userId,
      userEmail: input.billingCustomer.userEmail,
      organizationId: input.billingCustomer.organizationId,
      projectId: input.billingCustomer.projectId,
    },
    keywordsTotal: input.keywordIds ? input.keywordIds.length : keywords.length,
    keywordIds: input.keywordIds,
    trigger: "manual",
    workflowStartErrorMessage: "Failed to start rank check workflow",
  });
}

// A scheduled check this close covers the same keywords, so an automatic check
// now would bill the organization's key twice within the hour.
const AUTO_CHECK_SCHEDULE_WINDOW_MS = 60 * 60_000;

/**
 * The check that follows adding a domain or keywords, as opposed to the user
 * pressing "Check rankings": it yields to an armed scheduled check that is due
 * within the hour, and does nothing for a domain without keywords (a brand-new
 * domain; a re-added archived one keeps its keywords and does get checked).
 */
async function triggerAutoCheck(input: {
  configId: string;
  projectId: string;
  billingCustomer: BillingCustomerContext;
  keywordIds?: string[];
}): Promise<
  | RankCheckTriggerResult
  | { ok: false; reason: "scheduled_soon" | "no_keywords" }
> {
  const config = await getValidatedConfig(input.configId, input.projectId);
  const msUntilScheduled =
    config.scheduledEnabled && config.nextCheckAt
      ? new Date(config.nextCheckAt).getTime() - Date.now()
      : Infinity;
  if (msUntilScheduled <= AUTO_CHECK_SCHEDULE_WINDOW_MS) {
    return { ok: false, reason: "scheduled_soon" };
  }
  const keywordCount = await RankTrackingRepository.getKeywordCountForConfig(
    config.id,
  );
  if (keywordCount === 0) return { ok: false, reason: "no_keywords" };
  return triggerCheck(input);
}

async function getLatestRun(configId: string, projectId: string) {
  await getValidatedConfig(configId, projectId);
  const run = await RankTrackingRepository.getLatestRunForConfig(configId);
  if (!run) return null;

  // If the DB says the run is still active, check the workflow instance.
  // We only report staleness here — the next call to beginRankCheckRun will
  // mark a stale blocker as failed before retrying its insert. Mutating from
  // this read path caused a race where the original workflow kept running
  // while a replacement was started.
  const reconciliation = await reconcileActiveRankCheckRun(run);
  if (reconciliation) {
    return formatRun(run, {
      maybeStale: true,
      staleReason: reconciliation.errorMessage,
    });
  }

  return formatRun(run);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function normalizeDomain(domain: string): string {
  let d = domain.trim().toLowerCase();
  // Strip protocol
  d = d.replace(/^https?:\/\//, "");
  // Strip path, query string, and fragment
  d = d.replace(/[/?#].*$/, "");
  // Strip trailing slash
  d = d.replace(/\/+$/, "");
  // Strip www. prefix
  d = d.replace(/^www\./, "");
  if (!d) {
    throw new AppError("INTERNAL_ERROR", "Invalid domain");
  }
  return d;
}

type RunRow = NonNullable<
  Awaited<ReturnType<typeof RankTrackingRepository.getLatestRunForConfig>>
>;

function formatRun(
  run: RunRow,
  stale?: { maybeStale: boolean; staleReason: string },
) {
  return {
    id: run.id,
    status: run.status,
    keywordsTotal: run.keywordsTotal,
    keywordsChecked: run.keywordsChecked,
    isSubsetRun: run.isSubsetRun,
    errorMessage: run.errorMessage,
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    maybeStale: stale?.maybeStale ?? false,
    staleReason: stale?.staleReason ?? null,
  };
}

/**
 * Position history for one device over a tracker's last `runLimit` completed
 * full runs, plus the keywords it currently tracks so callers can name rows.
 * The project-scoped config lookup is the authorization gate for the
 * configId-keyed reads, so it runs first.
 */
async function getPositionHistory(input: {
  configId: string;
  projectId: string;
  /** Defaults to desktop, or mobile for a mobile-only tracker. */
  device?: "desktop" | "mobile";
  runLimit: number;
}) {
  const config = await RankTrackingRepository.getConfigById({
    configId: input.configId,
    projectId: input.projectId,
  });
  if (!config) {
    throw new AppError("NOT_FOUND", "Rank tracker not found in this project.");
  }
  const device =
    input.device ?? (config.devices === "mobile" ? "mobile" : "desktop");
  if (config.devices !== "both" && config.devices !== device) {
    throw new AppError(
      "VALIDATION_ERROR",
      `This tracker only checks ${config.devices}.`,
    );
  }
  const [keywords, cells] = await Promise.all([
    RankTrackingRepository.getKeywordsForConfig(input.configId),
    RankTrackingRepository.getPositionMatrix(
      input.configId,
      device,
      input.runLimit,
    ),
  ]);
  return { config, device, keywords, cells };
}

export const RankTrackingService = {
  createConfig,
  updateConfig,
  addKeywords: RankTrackingKeywordService.addKeywords,
  removeKeywords: RankTrackingKeywordService.removeKeywords,
  setKeywordsPinned: RankTrackingKeywordService.setKeywordsPinned,
  triggerCheck,
  getLatestRun,
  estimateCost: RankTrackingKeywordService.estimateCost,
  refreshKeywordMetrics: RankTrackingKeywordService.refreshKeywordMetrics,
  triggerAutoCheck,
  getPositionHistory,
};
