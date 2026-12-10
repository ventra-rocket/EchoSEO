import { sort } from "remeda";
import type { LocalPointError, LocalPointStatus } from "@/shared/local-seo";
import type {
  LocalRankPointRow,
  LocalRankRun,
} from "@/types/schemas/local-seo";
import {
  summarizeLocalPoints,
  topLocalCompetitors,
  type LocalCompetitor,
  type LocalGridSummary,
} from "./localRankAggregation";
import {
  readStoredListings,
  type LocalListing,
  type LocalTarget,
} from "./localRankMatching";

/** Listings shown when a cell is opened. */
const CELL_LISTINGS = 5;

export type LocalGridCell = {
  row: number;
  col: number;
  latitude: number;
  longitude: number;
  status: LocalPointStatus;
  rank: number | null;
  resultsCount: number | null;
  error: LocalPointError | null;
  topListings: { rank: number | null; title: string; sponsored: boolean }[];
};

export type LocalKeywordGrid = {
  keyword: string;
  summary: LocalGridSummary;
  cells: LocalGridCell[];
  competitors: LocalCompetitor[];
};

export type LocalRunGrid = {
  run: LocalRankRun;
  summary: LocalGridSummary;
  keywords: LocalKeywordGrid[];
  competitors: LocalCompetitor[];
};

function asPointError(value: string | null): LocalPointError | null {
  switch (value) {
    case "provider_error":
    case "key_missing":
    case "auth_failed":
    case "insufficient_credits":
    case "run_stopped":
      return value;
    default:
      return value == null ? null : "provider_error";
  }
}

type ParsedPoint = LocalRankPointRow & { parsedListings: LocalListing[] };

function competitorInput(rows: ParsedPoint[]) {
  return rows.map((row) => ({
    status: row.status,
    listings: row.parsedListings,
  }));
}

/** A run's points as one grid per keyword, with summaries and competitors. */
export function buildLocalRunGrid(
  run: LocalRankRun,
  points: LocalRankPointRow[],
): LocalRunGrid {
  const target: LocalTarget = {
    cid: run.cid,
    businessName: run.businessName,
    domain: run.domain,
  };
  const parsed = points.map((point) => ({
    ...point,
    parsedListings: readStoredListings(point.listings),
  }));
  const byKeyword = new Map<string, typeof parsed>();
  for (const point of parsed) {
    byKeyword.set(point.keyword, [
      ...(byKeyword.get(point.keyword) ?? []),
      point,
    ]);
  }
  const keywords = [...byKeyword.entries()].map(([keyword, rows]) => ({
    keyword,
    summary: summarizeLocalPoints(rows),
    competitors: topLocalCompetitors(competitorInput(rows), target),
    cells: sort(
      rows.map((row) => ({
        row: row.row,
        col: row.col,
        latitude: row.latitude,
        longitude: row.longitude,
        status: row.status,
        rank: row.rank,
        resultsCount: row.resultsCount,
        error: asPointError(row.error),
        topListings: row.parsedListings
          .slice(0, CELL_LISTINGS)
          .map((listing) => ({
            rank: listing.rank,
            title: listing.title,
            sponsored: listing.sponsored,
          })),
      })),
      (a, b) => a.row - b.row || a.col - b.col,
    ),
  }));

  return {
    run,
    summary: summarizeLocalPoints(parsed),
    keywords,
    competitors: topLocalCompetitors(competitorInput(parsed), target),
  };
}
