import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { LocalRankService } from "@/server/features/local-seo/LocalRankService";
import { resolveMapsSource } from "@/server/lib/seo-data/maps-source";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  createLocalTrackerSchema,
  getLocalRunSchema,
  localProjectSchema,
  localTrackerIdSchema,
  startLocalRunSchema,
  updateLocalTrackerSchema,
} from "@/types/schemas/local-seo";

// Every handler takes the project from the middleware, which has already
// checked the caller may see it (organization and teammate project scope);
// the repository then scopes each tracker and run to that project.

export const listLocalTrackers = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => localProjectSchema.parse(data))
  .handler(async ({ context }) => ({
    trackers: await LocalRankService.listTrackers(context.projectId),
    // New trackers start in the project's market.
    defaultLocationCode: context.project.locationCode,
    /** Null when no connected service can search Google Maps. */
    source: await resolveMapsSource(context.organizationId),
  }));

export const getLocalTracker = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => localTrackerIdSchema.parse(data))
  .handler(async ({ data, context }) => ({
    ...(await LocalRankService.getTrackerDetail(
      context.projectId,
      data.trackerId,
    )),
    source: await resolveMapsSource(context.organizationId),
  }));

export const createLocalTracker = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => createLocalTrackerSchema.parse(data))
  .handler(({ data, context }) =>
    LocalRankService.createTracker({ ...data, projectId: context.projectId }),
  );

export const updateLocalTracker = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => updateLocalTrackerSchema.parse(data))
  .handler(async ({ data, context }) => {
    await LocalRankService.updateTracker({
      ...data,
      projectId: context.projectId,
    });
    return { success: true };
  });

export const deleteLocalTracker = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => localTrackerIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    await LocalRankService.deleteTracker(context.projectId, data.trackerId);
    return { success: true };
  });

export const startLocalRun = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => startLocalRunSchema.parse(data))
  .handler(({ data, context }) =>
    LocalRankService.startRun({
      projectId: context.projectId,
      trackerId: data.trackerId,
      expectedSearches: data.expectedSearches,
      expectedSource: data.expectedSource,
      trigger: "manual",
      billingCustomer: {
        userId: context.userId,
        userEmail: context.userEmail,
        organizationId: context.organizationId,
        projectId: context.projectId,
      },
      workflow: env.LOCAL_RANK_WORKFLOW,
    }),
  );

export const getLocalRunGrid = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getLocalRunSchema.parse(data))
  .handler(({ data, context }) =>
    LocalRankService.getRunGrid(context.projectId, data.trackerId, data.runId),
  );
