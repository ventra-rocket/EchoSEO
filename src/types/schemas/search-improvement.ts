import { z } from "zod";

const projectId = z.string().min(1);
const taskId = z.string().min(1).max(64);

/** A page and query as Search Console reports them. */
export const searchPairShape = {
  pageUrl: z.url({ protocol: /^https?$/ }).max(2048),
  query: z.string().trim().min(1).max(500),
};

export const searchImprovementProjectSchema = z.object({ projectId });

export const searchTaskIdSchema = z.object({ projectId, taskId });

export const addSearchTaskSchema = z.object({ projectId, ...searchPairShape });

export const updateSearchTaskSchema = z.object({
  projectId,
  taskId,
  note: z.string().trim().max(2000).nullable().optional(),
  changedOn: z.iso.date().nullable().optional(),
});
