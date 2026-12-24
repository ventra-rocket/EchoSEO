/**
 * Local (Google Maps) rank grid: the pure rules shared by the server, the
 * dashboard and the MCP tool — grid geometry, distance units, limits and the
 * cost of a run. Nothing here touches the network or the database.
 */

export const LOCAL_GRID_SIZES = [3, 5, 7] as const;
export type LocalGridSize = (typeof LOCAL_GRID_SIZES)[number];

export const LOCAL_SCHEDULE_INTERVALS = [
  "manual",
  "weekly",
  "monthly",
] as const;
export type LocalScheduleInterval = (typeof LOCAL_SCHEDULE_INTERVALS)[number];

export const LOCAL_DISTANCE_UNITS = ["km", "mi"] as const;
export type LocalDistanceUnit = (typeof LOCAL_DISTANCE_UNITS)[number];

export const LOCAL_RUN_STATUSES = [
  "queued",
  "running",
  "completed",
  "partial",
  "failed",
] as const;
export type LocalRunStatus = (typeof LOCAL_RUN_STATUSES)[number];

export const LOCAL_POINT_STATUSES = ["pending", "completed", "failed"] as const;
export type LocalPointStatus = (typeof LOCAL_POINT_STATUSES)[number];

/** Services that can search Google Maps at a coordinate. */
export const LOCAL_RANK_SOURCES = ["brightdata", "dataforseo"] as const;
export type LocalRankSource = (typeof LOCAL_RANK_SOURCES)[number];

/**
 * Why a point has no rank, stored as a code so the dashboard can say it in the
 * reader's language. `provider_error` covers every refusal the provider gives
 * for one search; the account-wide ones stop the rest of the run. `cid_missing`
 * is a search whose listings lack the CID the tracker matches by, so it cannot
 * say the business is absent.
 */
export const LOCAL_POINT_ERRORS = [
  "provider_error",
  "key_missing",
  "auth_failed",
  "insufficient_credits",
  "cid_missing",
  "run_stopped",
] as const;
export type LocalPointError = (typeof LOCAL_POINT_ERRORS)[number];

/**
 * Listings requested per point from DataForSEO, which bills one request up to
 * depth 100. Bright Data has no such setting.
 */
export const LOCAL_RANK_DEPTH = 20;
/** Keywords one tracker may hold. */
export const MAX_LOCAL_KEYWORDS = 10;
/** Paid searches one run may make: points × keywords. */
export const MAX_LOCAL_SEARCHES_PER_RUN = 250;
/** Trackers one project may hold. */
export const MAX_LOCAL_TRACKERS_PER_PROJECT = 25;
/** Searches in flight at once inside one workflow step. */
export const LOCAL_SEARCH_CONCURRENCY = 5;
/**
 * A run still queued or running after this long lost its workflow (a deploy,
 * an engine outage). It is closed as partial so the tracker is usable again;
 * the points it saved stay.
 */
export const LOCAL_RUN_STALE_AFTER_MS = 45 * 60 * 1000;

/** DataForSEO Google Maps live search, one request up to depth 100. */
const LOCAL_MAPS_SEARCH_USD = 0.002;
/**
 * Bright Data's free monthly requests, shared by all its products, and its
 * pay-as-you-go price after them. https://brightdata.com/pricing/serp
 */
export const BRIGHTDATA_FREE_REQUESTS_PER_MONTH = 5_000;
export const BRIGHTDATA_USD_PER_1000_REQUESTS = 1.5;

const KM_PER_MILE = 1.609344;
export const MIN_LOCAL_SPACING_KM = 0.1;
export const MAX_LOCAL_SPACING_KM = 10;

/** Spacing presets offered by the form, in the unit the reader picked. */
export const LOCAL_SPACING_PRESETS: Record<LocalDistanceUnit, number[]> = {
  km: [0.5, 1, 2, 3, 5],
  mi: [0.25, 0.5, 1, 2, 3],
};

export function isLocalRunActive(status: LocalRunStatus) {
  return status === "queued" || status === "running";
}

export function kmToUnit(km: number, unit: LocalDistanceUnit) {
  return unit === "km" ? km : km / KM_PER_MILE;
}

export function unitToKm(value: number, unit: LocalDistanceUnit) {
  return unit === "km" ? value : value * KM_PER_MILE;
}

/** Distance rounded for display: two decimals under 10, one above. */
export function roundDistance(km: number, unit: LocalDistanceUnit) {
  const value = kmToUnit(km, unit);
  const factor = value < 10 ? 100 : 10;
  return Math.round(value * factor) / factor;
}

/** Edge-to-edge width of the grid, in km. */
export function localGridSpanKm(gridSize: number, spacingKm: number) {
  return (gridSize - 1) * spacingKm;
}

export function localSearchesPerRun(gridSize: number, keywords: number) {
  return gridSize * gridSize * keywords;
}

/**
 * The size of one run, and what it costs on the user's DataForSEO account
 * before any markup.
 */
export function estimateLocalRunUsd(gridSize: number, keywords: number) {
  const searches = localSearchesPerRun(gridSize, keywords);
  return {
    points: gridSize * gridSize,
    searches,
    costUsd: Math.round(searches * LOCAL_MAPS_SEARCH_USD * 10_000) / 10_000,
  };
}

/** The most keywords a grid of this size can carry inside the run cap. */
export function maxLocalKeywordsForGrid(gridSize: number) {
  return Math.min(
    MAX_LOCAL_KEYWORDS,
    Math.floor(MAX_LOCAL_SEARCHES_PER_RUN / (gridSize * gridSize)),
  );
}

type LocalGridPoint = {
  row: number;
  col: number;
  latitude: number;
  longitude: number;
};

// Mean length of one degree of latitude, and of longitude at the equator.
// Accurate to well under 1% at a few km, far finer than a Maps viewport.
const KM_PER_LATITUDE_DEGREE = 110.574;
const KM_PER_LONGITUDE_DEGREE_AT_EQUATOR = 111.32;

function kmPerLongitudeDegree(latitude: number) {
  const cosine = Math.abs(Math.cos((latitude * Math.PI) / 180));
  // Clamped so a center near a pole cannot divide by ~zero.
  return KM_PER_LONGITUDE_DEGREE_AT_EQUATOR * Math.max(cosine, 0.01);
}

/**
 * The N×N points around a center, `spacingKm` apart. Row zero is the northern
 * edge and column zero the western edge; points come in row-major order, so
 * index = row × N + col. Coordinates are rounded to 7 decimals (~1 cm).
 */
export function buildLocalGrid(
  center: { latitude: number; longitude: number },
  gridSize: number,
  spacingKm: number,
): LocalGridPoint[] {
  const middle = (gridSize - 1) / 2;
  const latitudeStep = spacingKm / KM_PER_LATITUDE_DEGREE;
  const longitudeStep = spacingKm / kmPerLongitudeDegree(center.latitude);
  return Array.from({ length: gridSize * gridSize }, (_, index) => {
    const row = Math.floor(index / gridSize);
    const col = index % gridSize;
    return {
      row,
      col,
      latitude: Number(
        (center.latitude + (middle - row) * latitudeStep).toFixed(7),
      ),
      longitude: Number(
        (center.longitude + (col - middle) * longitudeStep).toFixed(7),
      ),
    };
  });
}

/**
 * How far north and east of the center a point is, in km. Read from the
 * point's own coordinates, so a saved run stays right after the center moves.
 */
export function localPointOffsetKm(
  center: { latitude: number; longitude: number },
  point: { latitude: number; longitude: number },
) {
  return {
    north: (point.latitude - center.latitude) * KM_PER_LATITUDE_DEGREE,
    east:
      (point.longitude - center.longitude) *
      kmPerLongitudeDegree(center.latitude),
  };
}

/** Whether every point of the grid is a coordinate Maps accepts. */
export function isLocalGridOnMap(
  center: { latitude: number; longitude: number },
  gridSize: number,
  spacingKm: number,
) {
  return buildLocalGrid(center, gridSize, spacingKm).every(
    (point) =>
      Math.abs(point.latitude) <= 85 && Math.abs(point.longitude) <= 180,
  );
}

/**
 * One zoom for every point, wide enough to reach the grid's center from its
 * edge columns. Without it the provider picks a zoom per coordinate and ranks
 * stop being comparable; too tight a zoom leaves a business at the center
 * outside the edge points' viewport, which reads as "not found". A world tile
 * spans 40075·cos(lat)/2^z km and a mobile viewport about 1.5 tiles, so the
 * largest zoom whose half-width still covers ~1.25× the center-to-edge distance
 * is log2(24045·cos(lat)/distance).
 */
export function localGridZoom(
  grid: { gridSize: number; spacingKm: number },
  latitude: number,
) {
  const cosine = Math.max(Math.abs(Math.cos((latitude * Math.PI) / 180)), 0.01);
  const edgeKm = localGridSpanKm(grid.gridSize, grid.spacingKm) / 2;
  return Math.min(
    18,
    Math.max(4, Math.floor(Math.log2((24045 * cosine) / edgeKm))),
  );
}

/** The provider's `location_coordinate` for one point. */
export function localPointCoordinate(
  point: { latitude: number; longitude: number },
  zoom: number,
) {
  return `${point.latitude},${point.longitude},${zoom}z`;
}

/** Heatmap band for a rank: 1-3, 4-10, 11 and below, or not found. */
export type LocalRankBand = "top3" | "top10" | "below10" | "none";

export function localRankBand(rank: number | null): LocalRankBand {
  if (rank == null) return "none";
  if (rank <= 3) return "top3";
  if (rank <= 10) return "top10";
  return "below10";
}
