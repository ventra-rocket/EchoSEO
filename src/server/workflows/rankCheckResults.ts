import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import {
  pairKey,
  selectPairsToRecheck,
} from "@/server/features/rank-tracking/services/rankCheckRecheck";
import {
  isSuspiciousSerp,
  MIN_DOMAINS_TO_COMPARE,
  parseStoredStrings,
} from "@/server/features/rank-tracking/suspectSerp";
import type {
  RankCheckResult,
  RankCheckTaskInput,
} from "@/server/lib/dataforseo";

export type RankCheckResultWithDevice = RankCheckResult & {
  device: "desktop" | "mobile";
};

interface RunRef {
  runId: string;
  configId: string;
}

/**
 * How a step persists its results. A first read inserts every result. A second
 * read only replaces the first one when it is the better answer (see
 * saveSecondReads).
 */
export type SaveMode = "firstRead" | "secondRead";

/** Persists a step's results and returns how many snapshots it wrote. */
export async function saveResults(
  run: RunRef,
  results: RankCheckResultWithDevice[],
  mode: SaveMode,
): Promise<number> {
  if (results.length === 0) return 0;
  if (mode === "secondRead") return saveSecondReads(run, results);
  await RankTrackingRepository.insertSnapshots(
    results.map((r) => toSnapshotRow(run.runId, r)),
  );
  return results.length;
}

function toSnapshotRow(runId: string, r: RankCheckResultWithDevice) {
  return {
    runId,
    trackingKeywordId: r.keywordId,
    keyword: r.keyword,
    device: r.device,
    position: r.position,
    url: r.url,
    serpFeatures:
      r.serpFeatures.length > 0 ? JSON.stringify(r.serpFeatures) : null,
    topDomains: r.topDomains.length > 0 ? JSON.stringify(r.topDomains) : null,
  };
}

/**
 * Writes the second reads that beat the first. A made-up page never replaces
 * anything, and a read that found the domain always replaces the first. A
 * second miss replaces a suspect first read only when its page lists enough
 * sites to have been compared: a short page without the domain proves nothing,
 * so recording it would invent a drop. After a plain miss, two misses agree and
 * the stored one stands.
 *
 * The first read's suspect mark comes from the database, set when the pair was
 * selected, so a retried or replayed step decides the same way.
 */
async function saveSecondReads(
  run: RunRef,
  results: RankCheckResultWithDevice[],
): Promise<number> {
  const [firstReads, suspicious] = await Promise.all([
    RankTrackingRepository.getSnapshotsForRun(run.runId),
    findSuspiciousReads(run.configId, results),
  ]);
  const suspectFirstReads = new Set(
    firstReads
      .filter((s) => s.suspect)
      .map((s) => pairKey(s.trackingKeywordId, s.device)),
  );
  const better = results.filter((r) => {
    const key = pairKey(r.keywordId, r.device);
    if (suspicious.has(key)) return false;
    return (
      r.position !== null ||
      (suspectFirstReads.has(key) &&
        r.topDomains.length >= MIN_DOMAINS_TO_COMPARE)
    );
  });
  await RankTrackingRepository.replaceSnapshots(
    better.map((r) => toSnapshotRow(run.runId, r)),
  );
  return better.length;
}

/** pairKey of every read whose page matches no earlier check of its pair. */
async function findSuspiciousReads(
  configId: string,
  reads: ReadonlyArray<{
    keywordId: string;
    device: "desktop" | "mobile";
    topDomains: string[];
  }>,
): Promise<Set<string>> {
  const comparable = reads.filter(
    (read) => read.topDomains.length >= MIN_DOMAINS_TO_COMPARE,
  );
  const baselines = await RankTrackingRepository.getDomainBaselines(configId, [
    ...new Set(comparable.map((read) => read.keywordId)),
  ]);
  const earlierByPair = new Map<string, string[][]>();
  for (const row of baselines) {
    const key = pairKey(row.trackingKeywordId, row.device);
    const lists = earlierByPair.get(key) ?? [];
    lists.push(parseStoredStrings(row.topDomains));
    earlierByPair.set(key, lists);
  }

  const suspicious = new Set<string>();
  for (const read of comparable) {
    const key = pairKey(read.keywordId, read.device);
    if (isSuspiciousSerp(read.topDomains, earlierByPair.get(key) ?? [])) {
      suspicious.add(key);
    }
  }
  return suspicious;
}

/**
 * Picks the pairs of a run to read once more. Suspicious first reads are marked
 * suspect here, before any second read: the mark then stands by itself when the
 * second read fails, never arrives, or is suspicious too, and only a better
 * second read clears it. The run is still active, so completed runs are all
 * earlier checks.
 */
export async function selectRecheckPairs(
  run: RunRef & {
    keywords: Array<{ id: string; keyword: string }>;
    devices: Array<"desktop" | "mobile">;
  },
): Promise<RankCheckTaskInput[]> {
  const [current, previous] = await Promise.all([
    RankTrackingRepository.getSnapshotsForRun(run.runId),
    RankTrackingRepository.getLatestSnapshotsForKeywords(run.configId),
  ]);
  const suspicious = await findSuspiciousReads(
    run.configId,
    current.map((s) => ({
      keywordId: s.trackingKeywordId,
      device: s.device,
      topDomains: parseStoredStrings(s.topDomains),
    })),
  );
  await RankTrackingRepository.markSnapshotsSuspect(
    current
      .filter((s) => suspicious.has(pairKey(s.trackingKeywordId, s.device)))
      .map((s) => s.id),
  );
  return selectPairsToRecheck({
    keywords: run.keywords,
    devices: run.devices,
    current,
    previous,
    suspicious,
  });
}
