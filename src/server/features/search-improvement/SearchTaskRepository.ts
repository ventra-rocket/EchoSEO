import { and, desc, eq, type InferInsertModel } from "drizzle-orm";
import { db } from "@/db";
import { searchTasks } from "@/db/schema";

type SearchTaskInsert = InferInsertModel<typeof searchTasks>;

const owned = (projectId: string, id: string) =>
  and(eq(searchTasks.projectId, projectId), eq(searchTasks.id, id));

function list(projectId: string) {
  return db
    .select()
    .from(searchTasks)
    .where(eq(searchTasks.projectId, projectId))
    .orderBy(desc(searchTasks.createdAt));
}

async function get(projectId: string, id: string) {
  const [task] = await db
    .select()
    .from(searchTasks)
    .where(owned(projectId, id))
    .limit(1);
  return task ?? null;
}

/** Adds the task, or returns the id of the one already there for the pair. */
async function add(task: SearchTaskInsert): Promise<string> {
  await db.insert(searchTasks).values(task).onConflictDoNothing();
  const [row] = await db
    .select({ id: searchTasks.id })
    .from(searchTasks)
    .where(
      and(
        eq(searchTasks.projectId, task.projectId),
        eq(searchTasks.pageUrl, task.pageUrl),
        eq(searchTasks.query, task.query),
      ),
    )
    .limit(1);
  return row.id;
}

async function update(
  projectId: string,
  id: string,
  change: Partial<Pick<SearchTaskInsert, "note" | "changedOn">>,
): Promise<boolean> {
  const rows = await db
    .update(searchTasks)
    .set({ ...change, updatedAt: new Date().toISOString() })
    .where(owned(projectId, id))
    .returning({ id: searchTasks.id });
  return rows.length > 0;
}

async function remove(projectId: string, id: string): Promise<void> {
  await db.delete(searchTasks).where(owned(projectId, id));
}

export const SearchTaskRepository = { list, get, add, update, remove } as const;
