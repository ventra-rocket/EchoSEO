import { createServerFn } from "@tanstack/react-start";
import { waitUntil } from "cloudflare:workers";
import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import { RankTrackingService } from "@/server/features/rank-tracking/services/RankTrackingService";
import { getLatestResults } from "@/server/features/rank-tracking/services/rankTrackingResults";
import { RankTrackingSearchActualsService } from "@/server/features/rank-tracking/services/RankTrackingSearchActualsService";
import { AppError, asAppError } from "@/server/lib/errors";
import { isHostedServerAuthMode } from "@/server/lib/runtime-env";
import {
  orgMayUsePaidFeatures,
  type BillingCustomerContext,
} from "@/server/billing/subscription";
import { captureServerEvent } from "@/server/lib/posthog";
import { resolveSerpSource } from "@/server/lib/seo-data/serp-source";
import { limitSerpDepth } from "@/shared/serp-source";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  getConfigsSchema,
  createConfigSchema,
  updateConfigSchema,
  triggerCheckSchema,
  getLatestResultsSchema,
  getLatestRunSchema,
  getSearchActualsSchema,
  estimateCostSchema,
  addKeywordsSchema,
  removeKeywordsSchema,
  setKeywordsPinnedSchema,
  refreshMetricsSchema,
  getKeywordHistorySchema,
  getConfigTrendSchema,
  getPositionMatrixSchema,
} from "@/types/schemas/rank-tracking";

export interface RankKeywordHistoryPoint {
  device: "desktop" | "mobile";
  checkedAt: string;
  position: number | null;
  /** The check got an unusual results page, so it has no usable position. */
  suspect: boolean;
}

interface RankConfigTrendPoint {
  runId: string;
  checkedAt: string;
  top3: number;
  top4to10: number;
  top11to20: number;
  notRanking: number;
  /** Keywords the run set out to check that got no trusted result on this device. */
  noReliableData: number;
}

export interface RankPositionMatrixCell {
  runId: string;
  checkedAt: string;
  trackingKeywordId: string;
  position: number | null;
  /** False when the keyword was tracked but this run got no result for it. */
  checked: boolean;
  /** This run got an unusual results page, so it has no usable position. */
  suspect: boolean;
}

async function requireConfig(configId: string, projectId: string) {
  const config = await RankTrackingRepository.getConfigById({
    configId,
    projectId,
  });
  if (!config) {
    throw new AppError("INTERNAL_ERROR", "Rank tracking config not found");
  }
  return config;
}

export const getRankTrackingConfigs = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getConfigsSchema.parse(data))
  .handler(async ({ context }) => {
    const [configs, source] = await Promise.all([
      RankTrackingRepository.getConfigsForProject(context.projectId),
      resolveSerpSource(),
    ]);
    // The depth checks really read, so "not in top N" never claims more.
    return configs.map((config) => ({
      ...config,
      serpDepth: limitSerpDepth(config.serpDepth, source),
    }));
  });

export const getRankTrackingConfigSummaries = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getConfigsSchema.parse(data))
  .handler(async ({ context }) => {
    return RankTrackingRepository.getConfigSummaries(context.projectId);
  });

export const createRankTrackingConfig = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => createConfigSchema.parse(data))
  .handler(async ({ data, context }) => {
    const result = await RankTrackingService.createConfig({
      projectId: context.projectId,
      domain: data.domain,
      locationCode: data.locationCode,
      languageCode: data.languageCode,
      devices: data.devices,
      serpDepth: data.serpDepth,
      scheduleInterval: data.scheduleInterval,
      scheduleTime: data.scheduleTime,
      copyKeywordsFromConfigId: data.copyKeywordsFromConfigId,
    });

    // Re-adding an archived domain keeps its keywords, and a new location can
    // copy them; the keyword step then adds nothing new — so this is the only
    // place their check can start. A brand-new domain has no keywords yet and
    // starts nothing here.
    const autoCheck = await runAutoCheck({
      configId: result.configId,
      projectId: context.projectId,
      billingCustomer: context,
    });
    // Copied keywords start without metrics: volume and CPC are per country.
    if (result.copiedKeywords > 0) {
      await refreshMetricsAfterAdd(result.configId, context);
    }

    waitUntil(
      captureServerEvent({
        distinctId: context.userId,
        event: "rank_tracking:config_create",
        organizationId: context.organizationId,
        properties: {
          project_id: context.projectId,
          domain: data.domain,
          devices: data.devices ?? "both",
          schedule: data.scheduleInterval ?? "weekly",
        },
      }),
    );

    return {
      ...result,
      checkTriggered: autoCheck?.ok ?? false,
      checkScheduledSoon:
        autoCheck?.ok === false && autoCheck.reason === "scheduled_soon",
    };
  });

export const updateRankTrackingConfig = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => updateConfigSchema.parse(data))
  .handler(async ({ data, context }) => {
    await RankTrackingService.updateConfig(data.configId, context.projectId, {
      domain: data.domain,
      locationCode: data.locationCode,
      languageCode: data.languageCode,
      devices: data.devices,
      serpDepth: data.serpDepth,
      scheduleInterval: data.scheduleInterval,
      scheduleTime: data.scheduleTime,
      isActive: data.isActive,
      scheduledEnabled: data.scheduledEnabled,
    });
    return { success: true };
  });

export const triggerRankCheck = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => triggerCheckSchema.parse(data))
  .handler(async ({ data, context }) => {
    const isHosted = await isHostedServerAuthMode();
    if (isHosted && !(await orgMayUsePaidFeatures(context.organizationId))) {
      throw new AppError(
        "PAYMENT_REQUIRED",
        "Upgrade to the paid plan to run rank checks",
      );
    }

    const result = await RankTrackingService.triggerCheck({
      configId: data.configId,
      projectId: context.projectId,
      billingCustomer: context,
      keywordIds: data.keywordIds,
    });

    if (result.ok) {
      waitUntil(
        captureServerEvent({
          distinctId: context.userId,
          event: "rank_tracking:check_trigger",
          organizationId: context.organizationId,
          properties: {
            project_id: context.projectId,
            config_id: data.configId,
            run_id: result.runId,
          },
        }),
      );
    }

    return result;
  });

export const getLatestRankResults = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getLatestResultsSchema.parse(data))
  .handler(async ({ data, context }) => {
    return getLatestResults(
      data.configId,
      context.projectId,
      data.comparePeriod,
    );
  });

/**
 * Search Console actuals for the tracked keywords, fetched separately from the
 * snapshot rows on purpose: the table renders from D1 immediately, and a
 * missing grant or an unconnected property costs the overlay only.
 */
export const getRankTrackingSearchActuals = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getSearchActualsSchema.parse(data))
  .handler(async ({ data, context }) => {
    return RankTrackingSearchActualsService.getActuals({
      projectId: context.projectId,
      configId: data.configId,
    });
  });

export const getLatestRankRun = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getLatestRunSchema.parse(data))
  .handler(async ({ data, context }) => {
    return RankTrackingService.getLatestRun(data.configId, context.projectId);
  });

export const estimateRankCheckCost = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => estimateCostSchema.parse(data))
  .handler(async ({ data, context }) => {
    return RankTrackingService.estimateCost(data.configId, context.projectId);
  });

/**
 * The check that follows adding a domain or keywords. Skipped on a hosted free
 * plan, and never allowed to fail the add itself: the keywords are saved
 * either way, and the user can still start a check by hand.
 */
async function runAutoCheck(
  input: Parameters<typeof RankTrackingService.triggerAutoCheck>[0],
) {
  const isHosted = await isHostedServerAuthMode();
  if (
    isHosted &&
    !(await orgMayUsePaidFeatures(input.billingCustomer.organizationId))
  ) {
    return null;
  }
  try {
    const result = await RankTrackingService.triggerAutoCheck(input);
    if (!result.ok && result.reason !== "no_keywords") {
      console.info("[rank-tracking] auto-check skipped: %s", result.reason);
    }
    return result;
  } catch (err) {
    const appErr = asAppError(err);
    if (appErr?.code === "INSUFFICIENT_CREDITS") {
      console.info("[rank-tracking] auto-check skipped: insufficient credits");
    } else {
      console.error("[rank-tracking] auto-check failed:", err);
    }
    return null;
  }
}

export const addTrackingKeywords = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => addKeywordsSchema.parse(data))
  .handler(async ({ data, context }) => {
    const result = await RankTrackingService.addKeywords(
      data.configId,
      context.projectId,
      data.keywords,
      data.matchCase,
    );

    const autoCheck =
      result.addedIds.length > 0
        ? await runAutoCheck({
            configId: data.configId,
            projectId: context.projectId,
            billingCustomer: context,
            keywordIds: result.addedIds,
          })
        : null;

    // Fetch keyword metrics (awaited so they're in the DB before client re-fetches)
    if (result.added > 0) {
      await refreshMetricsAfterAdd(data.configId, context);
    }

    return {
      ...result,
      checkTriggered: autoCheck?.ok ?? false,
      checkScheduledSoon:
        autoCheck?.ok === false && autoCheck.reason === "scheduled_soon",
    };
  });

/**
 * Volume, difficulty and CPC for keywords just added. Never fails the add: the
 * keywords are saved either way and the user can refresh metrics by hand.
 */
async function refreshMetricsAfterAdd(
  configId: string,
  context: BillingCustomerContext & { projectId: string },
) {
  try {
    await RankTrackingService.refreshKeywordMetrics(
      configId,
      context.projectId,
      context,
    );
  } catch (err) {
    const appErr = asAppError(err);
    if (appErr?.code === "INSUFFICIENT_CREDITS") {
      console.info(
        "[rank-tracking] auto-metrics-refresh skipped: insufficient credits",
      );
    } else {
      console.error("[rank-tracking] auto-metrics-refresh failed:", err);
    }
  }
}

export const setTrackingKeywordsPinned = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => setKeywordsPinnedSchema.parse(data))
  .handler(async ({ data, context }) => {
    return RankTrackingService.setKeywordsPinned(
      data.configId,
      context.projectId,
      data.keywordIds,
      data.pinned,
    );
  });

export const removeTrackingKeywords = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => removeKeywordsSchema.parse(data))
  .handler(async ({ data, context }) => {
    await RankTrackingService.removeKeywords(
      data.configId,
      context.projectId,
      data.keywordIds,
    );
    return { removed: data.keywordIds.length };
  });

export const refreshTrackingKeywordMetrics = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => refreshMetricsSchema.parse(data))
  .handler(async ({ data, context }) => {
    const result = await RankTrackingService.refreshKeywordMetrics(
      data.configId,
      context.projectId,
      context,
    );

    waitUntil(
      captureServerEvent({
        distinctId: context.userId,
        event: "rank_tracking:metrics_refresh",
        organizationId: context.organizationId,
        properties: {
          project_id: context.projectId,
          config_id: data.configId,
          updated: result.updated,
        },
      }),
    );

    return result;
  });

export const getRankKeywordHistory = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getKeywordHistorySchema.parse(data))
  .handler(async ({ data, context }): Promise<RankKeywordHistoryPoint[]> => {
    await requireConfig(data.configId, context.projectId);
    return RankTrackingRepository.getKeywordHistory(
      data.configId,
      data.trackingKeywordId,
      data.sinceDays,
    );
  });

export const getRankConfigTrend = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getConfigTrendSchema.parse(data))
  .handler(async ({ data, context }): Promise<RankConfigTrendPoint[]> => {
    await requireConfig(data.configId, context.projectId);
    const rows = await RankTrackingRepository.getConfigTrend(
      data.configId,
      data.device,
      data.sinceDays,
    );
    // SQLite sum()/count() can return strings; coerce and derive "not ranking"
    // (position > 20 or null) as the remainder so the buckets cover every kw.
    return rows.map((row) => {
      const top3 = Number(row.top3) || 0;
      const top4to10 = Number(row.top4to10) || 0;
      const top11to20 = Number(row.top11to20) || 0;
      const total = Number(row.total) || 0;
      return {
        runId: row.runId,
        checkedAt: row.checkedAt,
        top3,
        top4to10,
        top11to20,
        notRanking: Math.max(0, total - top3 - top4to10 - top11to20),
        noReliableData: Math.max(0, (Number(row.keywordsTotal) || 0) - total),
      };
    });
  });

export const getRankPositionMatrix = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getPositionMatrixSchema.parse(data))
  .handler(async ({ data, context }): Promise<RankPositionMatrixCell[]> => {
    await requireConfig(data.configId, context.projectId);
    return RankTrackingRepository.getPositionMatrix(
      data.configId,
      data.device,
      data.runLimit,
    );
  });
