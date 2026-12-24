import { queryOptions } from "@tanstack/react-query";
import {
  getSearchTask,
  getSearchTaskBrief,
  getSearchTaskResult,
  listSearchTasks,
} from "@/serverFunctions/searchImprovement";

export function searchTasksQueryKey(projectId: string) {
  return ["searchTasks", projectId] as const;
}

export function searchTasksQueryOptions(projectId: string) {
  return queryOptions({
    queryKey: searchTasksQueryKey(projectId),
    queryFn: () => listSearchTasks({ data: { projectId } }),
  });
}

export function searchTaskQueryOptions(projectId: string, taskId: string) {
  return queryOptions({
    queryKey: [...searchTasksQueryKey(projectId), taskId],
    queryFn: () => getSearchTask({ data: { projectId, taskId } }),
  });
}

/** Reads the live page, so it only runs again when the user asks. */
export function searchTaskBriefQueryOptions(projectId: string, taskId: string) {
  return queryOptions({
    queryKey: ["searchTaskBrief", projectId, taskId],
    queryFn: () => getSearchTaskBrief({ data: { projectId, taskId } }),
    staleTime: Infinity,
    retry: false,
  });
}

export function searchTaskResultQueryOptions(
  projectId: string,
  taskId: string,
  changedOn: string,
) {
  return queryOptions({
    queryKey: ["searchTaskResult", projectId, taskId, changedOn],
    queryFn: () => getSearchTaskResult({ data: { projectId, taskId } }),
  });
}
