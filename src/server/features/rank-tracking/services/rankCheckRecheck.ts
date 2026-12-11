/**
 * Which "not found" results of a run deserve one more read before they stand.
 *
 * DataForSEO sometimes returns a results page that leaves out a site that
 * really ranks, so a miss is only worth a second look when something says the
 * domain should be there: it ranked on this keyword/device at the last check,
 * it ranks on the keyword's other device in this same run, or the keyword has
 * never been checked before (a new keyword's first answer sets its baseline).
 *
 * Each selected pair costs exactly one extra read. A miss that follows a miss
 * is not selected, so a keyword that has really dropped out is rechecked once,
 * in the run where it drops, and never again — the spend cannot repeat on every
 * scheduled run. An unanswered pair (the call failed) is not a miss and is left
 * for the next run.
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

function pairKey(keywordId: string, device: Device) {
  return `${keywordId}:${device}`;
}

export function selectMissesToRecheck(input: {
  keywords: ReadonlyArray<{ id: string; keyword: string }>;
  devices: ReadonlyArray<Device>;
  /** This run's snapshots so far. */
  current: ReadonlyArray<SnapshotLike>;
  /** The latest earlier snapshot per keyword/device, from completed runs. */
  previous: ReadonlyArray<SnapshotLike>;
}): RecheckPair[] {
  const currentByPair = new Map(
    input.current.map((s) => [pairKey(s.trackingKeywordId, s.device), s]),
  );
  const previousByPair = new Map(
    input.previous.map((s) => [pairKey(s.trackingKeywordId, s.device), s]),
  );
  const checkedBefore = new Set(input.previous.map((s) => s.trackingKeywordId));

  const pairs: RecheckPair[] = [];
  for (const kw of input.keywords) {
    for (const device of input.devices) {
      const result = currentByPair.get(pairKey(kw.id, device));
      if (!result || result.position !== null) continue;
      const otherDevice: Device = device === "desktop" ? "mobile" : "desktop";
      const rankedOnOtherDevice =
        currentByPair.get(pairKey(kw.id, otherDevice))?.position != null;
      const rankedLastTime =
        previousByPair.get(pairKey(kw.id, device))?.position != null;
      if (rankedOnOtherDevice || rankedLastTime || !checkedBefore.has(kw.id)) {
        pairs.push({ keywordId: kw.id, keyword: kw.keyword, device });
      }
    }
  }
  return pairs;
}
