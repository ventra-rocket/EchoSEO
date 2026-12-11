import {
  buildLocalGrid,
  LOCAL_SPACING_PRESETS,
  unitToKm,
  type LocalDistanceUnit,
  type LocalGridSize,
  type LocalScheduleInterval,
} from "@/shared/local-seo";
import {
  DEFAULT_LOCATION_CODE,
  getLanguageCode,
  LOCATION_OPTIONS,
} from "@/shared/keyword-locations";
import type { LocalRankTracker } from "@/types/schemas/local-seo";

/** The tracker form's editable state, kept as typed so inputs stay free. */
export type LocalTrackerDraft = {
  businessName: string;
  cid: string;
  domain: string;
  address: string;
  latitude: string;
  longitude: string;
  locationCode: number;
  languageCode: string;
  gridSize: LocalGridSize;
  distanceUnit: LocalDistanceUnit;
  spacingKm: number;
  keywordsText: string;
  scheduleInterval: LocalScheduleInterval;
};

/** Miles are the everyday unit in these markets; km everywhere else. */
const MILE_COUNTRIES: Record<string, true> = {
  US: true,
  GB: true,
  LR: true,
  MM: true,
};

export function defaultDistanceUnit(countryCode: string): LocalDistanceUnit {
  return MILE_COUNTRIES[countryCode] ? "mi" : "km";
}

export function countryOf(locationCode: number) {
  return (
    LOCATION_OPTIONS.find((option) => option.code === locationCode)
      ?.shortLabel ?? "US"
  );
}

function locationCodeOf(countryCode: string) {
  return (
    LOCATION_OPTIONS.find((option) => option.shortLabel === countryCode)
      ?.code ?? DEFAULT_LOCATION_CODE
  );
}

export function draftFromTracker(
  tracker: LocalRankTracker | null,
  keywords: string[],
  fallbackLocationCode = DEFAULT_LOCATION_CODE,
): LocalTrackerDraft {
  if (!tracker) {
    const unit = defaultDistanceUnit(countryOf(fallbackLocationCode));
    return {
      businessName: "",
      cid: "",
      domain: "",
      address: "",
      latitude: "",
      longitude: "",
      locationCode: fallbackLocationCode,
      languageCode: getLanguageCode(fallbackLocationCode),
      gridSize: 5,
      distanceUnit: unit,
      spacingKm: unitToKm(LOCAL_SPACING_PRESETS[unit][1], unit),
      keywordsText: "",
      scheduleInterval: "manual",
    };
  }
  return {
    businessName: tracker.businessName,
    cid: tracker.cid ?? "",
    domain: tracker.domain ?? "",
    address: tracker.address ?? "",
    latitude: String(tracker.latitude),
    longitude: String(tracker.longitude),
    locationCode: locationCodeOf(tracker.countryCode),
    languageCode: tracker.languageCode,
    gridSize:
      tracker.gridSize === 3 || tracker.gridSize === 7 ? tracker.gridSize : 5,
    distanceUnit: tracker.distanceUnit,
    spacingKm: tracker.spacingKm,
    keywordsText: keywords.join("\n"),
    scheduleInterval: tracker.scheduleInterval,
  };
}

export function parseDraftKeywords(text: string) {
  return text
    .split(/[\n,]/)
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

/** Center as numbers, or null while either field is not a coordinate. */
export function draftCenter(
  draft: Pick<LocalTrackerDraft, "latitude" | "longitude">,
) {
  if (draft.latitude.trim() === "" || draft.longitude.trim() === "")
    return null;
  const latitude = Number(draft.latitude);
  const longitude = Number(draft.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 85 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

export type CenterDirection = "north" | "south" | "east" | "west";

// Neighbour of the middle cell in a 3×3 grid, by direction.
const NEIGHBOUR_INDEX: Record<CenterDirection, number> = {
  north: 1,
  west: 3,
  east: 5,
  south: 7,
};

/** The center moved one grid step, so a re-centred grid stays aligned. */
export function moveCenter(
  center: { latitude: number; longitude: number },
  spacingKm: number,
  direction: CenterDirection,
) {
  const point = buildLocalGrid(center, 3, spacingKm)[
    NEIGHBOUR_INDEX[direction]
  ];
  return { latitude: point.latitude, longitude: point.longitude };
}

export function draftToInput(draft: LocalTrackerDraft) {
  const center = draftCenter(draft);
  if (!center) return null;
  return {
    businessName: draft.businessName.trim(),
    cid: draft.cid.trim() || null,
    domain: draft.domain.trim() || null,
    address: draft.address.trim() || null,
    ...center,
    gridSize: draft.gridSize,
    spacingKm: draft.spacingKm,
    distanceUnit: draft.distanceUnit,
    countryCode: countryOf(draft.locationCode),
    languageCode: draft.languageCode,
    scheduleInterval: draft.scheduleInterval,
    keywords: parseDraftKeywords(draft.keywordsText),
  };
}
