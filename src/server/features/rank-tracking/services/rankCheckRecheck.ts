/**
 * Which results of a run deserve one more read before they stand.
 *
 * Two kinds qualify. A suspicious read came back with a page that looks made up
 * (see suspectSerp.ts). A miss came back without the domain: DataForSEO
 * sometimes returns a results page that leaves out a site that really ranks, so
 * a miss is worth a second look when something says the domain should be there:
 * it ranked on this keyword/device at the last trusted check, it ranks on the
 * keyword's other device in this same run, or the keyword has never been
 * checked before (a new keyword's first answer sets its baseline).
 *
 * Each selected pair costs exactly one extra read, also when it is both. A miss
 * that follows a trusted miss is not selected, so a keyword that has really
 * dropped out is not reread on every scheduled run. An unanswered pair (the
 * call failed) is neither and is left for the next run.
 *
 * Kept free of Workers imports so the selection stays directly testable.
 */

type Device = "desktop" | "mobile";

interface SnapshotLike {
  trackingKeywordId: string;
  device: Device;
  position: number | null;
}

interface RecheckPair {
  keywordId: string;
  keyword: string;
  device: Device;
}

export function pairKey(keywordId: string, device: Device) {
  return `${keywordId}:${device}`;
}

export function selectPairsToRecheck(input: {
  keywords: ReadonlyArray<{ id: string; keyword: string }>;
  devices: ReadonlyArray<Device>;
  /** This run's snapshots so far. */
  current: ReadonlyArray<SnapshotLike>;
  /** The latest earlier trusted snapshot per pair, from completed runs. */
  previous: ReadonlyArray<SnapshotLike>;
  /** pairKey of every snapshot in `current` whose page looks made up. */
  suspicious: ReadonlySet<string>;
}): RecheckPair[] {
  const currentByPair = new Map(
    input.current.map((s) => [pairKey(s.trackingKeywordId, s.device), s]),
  );
  const previousByPair = new Map(
    input.previous.map((s) => [pairKey(s.trackingKeywordId, s.device), s]),
  );
  const checkedBefore = new Set(input.previous.map((s) => s.trackingKeywordId));

  const isDoubtfulMiss = (keywordId: string, device: Device) => {
    const result = currentByPair.get(pairKey(keywordId, device));
    if (!result || result.position !== null) return false;
    const otherDevice: Device = device === "desktop" ? "mobile" : "desktop";
    return (
      currentByPair.get(pairKey(keywordId, otherDevice))?.position != null ||
      previousByPair.get(pairKey(keywordId, device))?.position != null ||
      !checkedBefore.has(keywordId)
    );
  };

  const pairs: RecheckPair[] = [];
  for (const kw of input.keywords) {
    for (const device of input.devices) {
      if (
        input.suspicious.has(pairKey(kw.id, device)) ||
        isDoubtfulMiss(kw.id, device)
      ) {
        pairs.push({ keywordId: kw.id, keyword: kw.keyword, device });
      }
    }
  }
  return pairs;
}
