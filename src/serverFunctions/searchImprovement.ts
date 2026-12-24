import { createServerFn } from "@tanstack/react-start";
import { disconnectedState } from "@/server/features/gsc/disconnectedState";
import { PageBriefService } from "@/server/features/search-improvement/PageBriefService";
import { SearchDropsService } from "@/server/features/search-improvement/SearchDropsService";
import { SearchTaskService } from "@/server/features/search-improvement/SearchTaskService";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  addSearchTaskSchema,
  searchImprovementProjectSchema,
  searchTaskIdSchema,
  updateSearchTaskSchema,
} from "@/types/schemas/search-improvement";

/** The site's last week against its usual one. Null when nothing is wrong or
 *  Search Console is not connected, which the home page already reports. */
export const getTrafficDrop = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => searchImprovementProjectSchema.parse(data))
  .handler(async ({ context }) => {
    try {
      return await SearchDropsService.checkTraffic(
        context.projectId,
        new Date(),
      );
    } catch (error) {
      if (disconnectedState(error)) return null;
      throw error;
    }
  });

export const listSearchTasks = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => searchImprovementProjectSchema.parse(data))
  .handler(({ context }) => SearchTaskService.list(context.projectId));

export const addSearchTask = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => addSearchTaskSchema.parse(data))
  .handler(async ({ data, context }) => ({
    taskId: await SearchTaskService.add({
      projectId: context.projectId,
      pageUrl: data.pageUrl,
      query: data.query,
    }),
  }));

export const getSearchTask = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => searchTaskIdSchema.parse(data))
  .handler(({ data, context }) =>
    SearchTaskService.get(context.projectId, data.taskId),
  );

export const updateSearchTask = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => updateSearchTaskSchema.parse(data))
  .handler(async ({ data, context }) => {
    await SearchTaskService.update(context.projectId, data.taskId, {
      note: data.note,
      changedOn: data.changedOn,
    });
    return { success: true };
  });

export const deleteSearchTask = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => searchTaskIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    await SearchTaskService.remove(context.projectId, data.taskId);
    return { success: true };
  });

/** Free: reads the page, Search Console and Google's suggestions. */
export const getSearchTaskBrief = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => searchTaskIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { pageUrl, query } = await SearchTaskService.get(
      context.projectId,
      data.taskId,
    );
    return PageBriefService.build({
      projectId: context.projectId,
      organizationId: context.organizationId,
      pageUrl,
      query,
      locationCode: context.project.locationCode,
      languageCode: context.project.languageCode,
    });
  });

export const getSearchTaskResult = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => searchTaskIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    try {
      return {
        connected: true as const,
        result: await SearchTaskService.readResult(
          context.projectId,
          data.taskId,
        ),
      };
    } catch (error) {
      const state = disconnectedState(error);
      if (state) return state;
      throw error;
    }
  });
