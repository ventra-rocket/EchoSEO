import type { InferSelectModel } from "drizzle-orm";
import { z } from "zod";
import { rankTrackingConfigs } from "@/db/app.schema";
import { domainField } from "@/types/schemas/domain";
import {
  isSupportedLanguageCode,
  isSupportedLocationCode,
} from "@/shared/keyword-locations";
import { isValidTimeZone } from "@/shared/rank-schedule";

// ---------------------------------------------------------------------------
// DB-derived types
// ---------------------------------------------------------------------------

export type RankTrackingConfig = InferSelectModel<typeof rankTrackingConfigs>;

// ---------------------------------------------------------------------------
// API / UI types
// ---------------------------------------------------------------------------

export type RankCheckTriggerResult =
  | {
      ok: true;
      runId: string;
    }
  | {
      ok: false;
      reason: "already_running";
      blockingRunId: string | null;
    };

export interface RankTrackingDeviceResult {
  /** From the last trusted check. */
  position: number | null;
  previousPosition: number | null;
  rankingUrl: string | null;
  serpFeatures: string[];
  /** When the shown position was checked; null before the first result. */
  checkedAt: string | null;
  /**
   * Set when a newer check got an unusual results page that was not trusted, so
   * the position shown is an older one. With a null `checkedAt` there is no
   * trusted position at all.
   */
  suspectCheckedAt: string | null;
}

/** Search Console actuals for one tracked keyword. Kept in its own object so a
 *  GSC average can never be read as one of the SERP position fields above. */
export interface RankTrackingRowActuals {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface RankTrackingRow {
  trackingKeywordId: string;
  keyword: string;
  searchVolume: number | null;
  /** Tracked exactly as typed rather than lowercased. */
  matchCase: boolean;
  /** Pinned to the top of the tracker's table for everyone in the project. */
  pinned: boolean;
  keywordDifficulty: number | null;
  cpc: number | null;
  desktop: RankTrackingDeviceResult;
  mobile: RankTrackingDeviceResult;
  /** Absent until the Search Console overlay resolves; null once it has and
   *  this keyword had no row in the window. */
  gsc?: RankTrackingRowActuals | null;
}

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const devicesEnum = z.enum(rankTrackingConfigs.devices.enumValues);
const scheduleEnum = z.enum(rankTrackingConfigs.scheduleInterval.enumValues);
// Rank tracking runs against the SERP API, which serves any language in any
// country — so no country pairing is enforced here. An *unknown* code is a
// different matter: DataForSEO rejects it as an opaque, already-charged
// "Invalid Field: 'language_code'." task failure, so reject it at cost 0.
const languageCodeField = z
  .string()
  .max(10)
  .refine(isSupportedLanguageCode, "Unsupported language code");
// Trackers only offer the country list, and a code outside it (a city code, a
// typo through the API) makes every task of every check fail at DataForSEO
// with an opaque, charged "Invalid Field: 'location_code'." — so refuse it at
// save time instead.
const locationCodeField = z
  .number()
  .int()
  .positive()
  .refine(isSupportedLocationCode, "Unsupported country");
// The wall-clock time scheduled checks run at, in the chooser's own timezone.
// Stored as picked, so each next run is computed in that zone.
export const scheduleTimeSchema = z.object({
  /** 0 = Sunday. Required for weekly schedules, ignored by the others. */
  weekday: z.number().int().min(0).max(6).optional(),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  timeZone: z.string().max(64).refine(isValidTimeZone, "Unknown timezone"),
});
export type RankCheckScheduleTime = z.infer<typeof scheduleTimeSchema>;

export const getConfigsSchema = z.object({
  projectId: z.string().uuid(),
});

export const createConfigSchema = z.object({
  projectId: z.string().uuid(),
  domain: domainField,
  locationCode: locationCodeField.optional(),
  languageCode: languageCodeField.optional(),
  devices: devicesEnum.optional(),
  serpDepth: z.number().int().min(10).max(100).multipleOf(10),
  scheduleInterval: scheduleEnum.optional(),
  scheduleTime: scheduleTimeSchema.optional(),
  // Start the new tracker with this tracker's keywords (and pins). Used when
  // adding another country or language for a domain already tracked.
  copyKeywordsFromConfigId: z.string().uuid().optional(),
});

export const updateConfigSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  domain: domainField.optional(),
  locationCode: locationCodeField.optional(),
  languageCode: languageCodeField.optional(),
  devices: devicesEnum.optional(),
  serpDepth: z.number().int().min(10).max(100).multipleOf(10).optional(),
  scheduleInterval: scheduleEnum.optional(),
  scheduleTime: scheduleTimeSchema.optional(),
  isActive: z.boolean().optional(),
  // Opt this config into the scheduled cron (default off at creation).
  scheduledEnabled: z.boolean().optional(),
});

export const triggerCheckSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  keywordIds: z.array(z.string().uuid()).max(2000).optional(),
});

export const comparePeriodSchema = z.enum(["1d", "7d", "30d", "90d"]);
export type ComparePeriod = z.infer<typeof comparePeriodSchema>;

export const getLatestResultsSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  comparePeriod: comparePeriodSchema.optional(),
});

export const getLatestRunSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
});

export const getSearchActualsSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
});

export const estimateCostSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
});

export const addKeywordsSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  keywords: z.array(z.string().min(1).max(200)).min(1).max(2000),
  matchCase: z.boolean().optional(),
});

export const removeKeywordsSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  keywordIds: z.array(z.string().uuid()).min(1).max(2000),
});

export const setKeywordsPinnedSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  keywordIds: z.array(z.string().uuid()).min(1).max(2000),
  pinned: z.boolean(),
});

export const refreshMetricsSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
});

const deviceEnum = z.enum(["desktop", "mobile"]);
const sinceDaysField = z.number().int().positive().max(730).default(365);

export const getKeywordHistorySchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  trackingKeywordId: z.string().uuid(),
  sinceDays: sinceDaysField,
});

export const getConfigTrendSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  device: deviceEnum,
  sinceDays: sinceDaysField,
});

export const getPositionMatrixSchema = z.object({
  projectId: z.string().uuid(),
  configId: z.string().uuid(),
  device: deviceEnum,
  runLimit: z.number().int().positive().max(26).default(12),
});
