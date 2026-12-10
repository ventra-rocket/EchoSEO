import { sort } from "remeda";
import type { LocalPointStatus } from "@/shared/local-seo";
import {
  competitorKey,
  isTargetListing,
  type LocalListing,
  type LocalTarget,
} from "./localRankMatching";

export type LocalGridSummary = {
  points: number;
  completed: number;
  failed: number;
  pending: number;
  /** Completed points where the business was listed. */
  found: number;
  top3: number;
  /** Mean rank over the points where the business was found. */
  averageRank: number | null;
  /** Share of completed points with the business in the top 3, 0-100. */
  top3Percent: number | null;
};

export type LocalCompetitor = {
  title: string;
  cid: string | null;
  domain: string | null;
  rating: number | null;
  reviews: number | null;
  /** Completed points where it was listed (unpaid). */
  appearances: number;
  top3: number;
  averageRank: number;
};

type SummarizablePoint = { status: LocalPointStatus; rank: number | null };

export function summarizeLocalPoints(
  points: SummarizablePoint[],
): LocalGridSummary {
  let completed = 0;
  let failed = 0;
  let found = 0;
  let top3 = 0;
  let rankTotal = 0;
  for (const point of points) {
    if (point.status === "failed") failed++;
    if (point.status !== "completed") continue;
    completed++;
    if (point.rank == null) continue;
    found++;
    rankTotal += point.rank;
    if (point.rank <= 3) top3++;
  }
  return {
    points: points.length,
    completed,
    failed,
    pending: points.length - completed - failed,
    found,
    top3,
    averageRank: found ? Math.round((rankTotal / found) * 10) / 10 : null,
    top3Percent: completed ? Math.round((top3 / completed) * 100) : null,
  };
}

type CompetitorTally = Omit<LocalCompetitor, "averageRank"> & {
  rankTotal: number;
};

/**
 * The businesses other than the tracked one that show up at the most points,
 * then by better average rank. Sponsored listings are not competitors here:
 * they bought the slot rather than ranking for it.
 */
export function topLocalCompetitors(
  points: { status: LocalPointStatus; listings: LocalListing[] }[],
  target: LocalTarget,
  limit = 10,
): LocalCompetitor[] {
  const tallies = new Map<string, CompetitorTally>();
  for (const point of points) {
    if (point.status !== "completed") continue;
    for (const listing of point.listings) {
      if (listing.rank == null || isTargetListing(listing, target)) continue;
      const key = competitorKey(listing);
      const tally = tallies.get(key) ?? {
        title: listing.title,
        cid: listing.cid,
        domain: listing.domain,
        rating: listing.rating,
        reviews: listing.reviews,
        appearances: 0,
        top3: 0,
        rankTotal: 0,
      };
      tally.appearances++;
      tally.rankTotal += listing.rank;
      if (listing.rank <= 3) tally.top3++;
      tallies.set(key, tally);
    }
  }
  const competitors = [...tallies.values()].map(({ rankTotal, ...tally }) => ({
    ...tally,
    averageRank: Math.round((rankTotal / tally.appearances) * 10) / 10,
  }));
  return sort(
    competitors,
    (a, b) =>
      b.appearances - a.appearances ||
      a.averageRank - b.averageRank ||
      a.title.localeCompare(b.title),
  ).slice(0, limit);
}
