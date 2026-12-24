import { db } from "@/db";

const STATEMENTS_PER_BATCH = 100;
type BatchStatement = Parameters<typeof db.batch>[0][number];

export async function executeInBatches<T>(
  items: T[],
  buildStatement: (item: T) => BatchStatement,
) {
  for (let i = 0; i < items.length; i += STATEMENTS_PER_BATCH) {
    const chunk = items.slice(i, i + STATEMENTS_PER_BATCH).map(buildStatement);
    const [first, ...rest] = chunk;
    if (!first) continue;
    await db.batch([first, ...rest]);
  }
}
