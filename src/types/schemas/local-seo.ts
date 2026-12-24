import type { InferSelectModel } from "drizzle-orm";
import { z } from "zod";
import type {
  localRankPoints,
  localRankRuns,
  localRankTrackers,
} from "@/db/local-seo.schema";
import { domainField } from "@/types/schemas/domain";
import {
  isSupportedLanguageCode,
  LOCATION_OPTIONS,
} from "@/shared/keyword-locations";
import {
  LOCAL_DISTANCE_UNITS,
  LOCAL_GRID_SIZES,
  LOCAL_RANK_SOURCES,
  LOCAL_SCHEDULE_INTERVALS,
  MAX_LOCAL_KEYWORDS,
  MAX_LOCAL_SPACING_KM,
  MIN_LOCAL_SPACING_KM,
} from "@/shared/local-seo";

export type LocalRankTracker = InferSelectModel<typeof localRankTrackers>;
export type LocalRankRun = InferSelectModel<typeof localRankRuns>;
export type LocalRankPointRow = InferSelectModel<typeof localRankPoints>;

const COUNTRY_CODES = new Set(LOCATION_OPTIONS.map((o) => o.shortLabel));

const projectId = z.string().min(1);
const trackerId = z.string().min(1).max(64);

const MAX_LOCAL_KEYWORD_LENGTH = 120;

const keywordsField = z
  .array(z.string().trim().min(1).max(MAX_LOCAL_KEYWORD_LENGTH))
  .min(1)
  .max(MAX_LOCAL_KEYWORDS)
  // Case and spacing variants are the same Maps search; keep one.
  .transform((keywords) => [
    ...new Map(
      keywords.map((k) => [k.replace(/\s+/g, " ").toLowerCase(), k]),
    ).keys(),
  ]);

const gridSizeField = z
  .number()
  .int()
  .refine(
    (value) => (LOCAL_GRID_SIZES as readonly number[]).includes(value),
    "Choose a 3×3, 5×5 or 7×7 grid",
  );

const localAreaShape = {
  latitude: z.number().min(-85).max(85),
  longitude: z.number().min(-180).max(180),
  gridSize: gridSizeField,
  spacingKm: z.number().min(MIN_LOCAL_SPACING_KM).max(MAX_LOCAL_SPACING_KM),
  distanceUnit: z.enum(LOCAL_DISTANCE_UNITS),
};

const localBusinessShape = {
  businessName: z.string().trim().min(1).max(300),
  // A CID is a decimal 64-bit number; anything else would never match.
  cid: z
    .string()
    .trim()
    .regex(/^\d{1,20}$/, "A CID is a number")
    .nullable(),
  domain: domainField.nullable(),
  address: z.string().trim().max(500).nullable(),
};

const localMarketShape = {
  countryCode: z
    .string()
    .refine((code) => COUNTRY_CODES.has(code), "Unsupported country"),
  languageCode: z
    .string()
    .max(10)
    .refine(isSupportedLanguageCode, "Unsupported language code"),
  scheduleInterval: z.enum(LOCAL_SCHEDULE_INTERVALS),
};

export const localProjectSchema = z.object({ projectId });
export const localTrackerIdSchema = localProjectSchema.extend({ trackerId });

export const createLocalTrackerSchema = localProjectSchema.extend({
  ...localBusinessShape,
  ...localAreaShape,
  ...localMarketShape,
  keywords: keywordsField,
});

export const updateLocalTrackerSchema = localTrackerIdSchema.extend({
  ...localBusinessShape,
  ...localAreaShape,
  ...localMarketShape,
  keywords: keywordsField,
});

export const startLocalRunSchema = localTrackerIdSchema.extend({
  /**
   * The searches the owner saw in the estimate. A run whose size changed in
   * between (a teammate edited the tracker) is refused rather than charged.
   */
  expectedSearches: z.number().int().positive(),
  /** The service whose price the owner saw. */
  expectedSource: z.enum(LOCAL_RANK_SOURCES),
});

export const getLocalRunSchema = localTrackerIdSchema.extend({
  runId: z.string().min(1).max(64),
});

export type CreateLocalTrackerInput = z.infer<typeof createLocalTrackerSchema>;
export type UpdateLocalTrackerInput = z.infer<typeof updateLocalTrackerSchema>;
