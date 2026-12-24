import { eq, type InferInsertModel } from "drizzle-orm";
import { db } from "@/db";
import { rankSnapshots } from "@/db/schema";
import { executeInBatches } from "./executeInBatches";

type NewSnapshot = Omit<
  InferInsertModel<typeof rankSnapshots>,
  "id" | "checkedAt"
>;

export async function insertSnapshots(snapshots: NewSnapshot[]) {
  await executeInBatches(snapshots, (snapshot) =>
    db.insert(rankSnapshots).values(snapshot).onConflictDoNothing(),
  );
}

/**
 * Overwrite a run's snapshot for the same keyword/device with a recheck's
 * result. The caller only passes second reads it trusts over the first, so the
 * row stops being suspect.
 */
export async function replaceSnapshots(snapshots: NewSnapshot[]) {
  await executeInBatches(snapshots, (snapshot) =>
    db
      .insert(rankSnapshots)
      .values(snapshot)
      .onConflictDoUpdate({
        target: [
          rankSnapshots.runId,
          rankSnapshots.trackingKeywordId,
          rankSnapshots.device,
        ],
        set: {
          position: snapshot.position,
          url: snapshot.url,
          serpFeatures: snapshot.serpFeatures,
          topDomains: snapshot.topDomains ?? null,
          suspect: false,
        },
      }),
  );
}

export async function markSnapshotsSuspect(snapshotIds: number[]) {
  await executeInBatches(snapshotIds, (id) =>
    db
      .update(rankSnapshots)
      .set({ suspect: true })
      .where(eq(rankSnapshots.id, id)),
  );
}
