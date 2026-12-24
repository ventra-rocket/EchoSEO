import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { assertAiSearchPaidPlan } from "@/server/features/ai-search/services/paidPlanGate";
import {
  addAiVisibilityPrompts,
  getAiVisibilityOverview,
  getAiVisibilityPromptAnswers,
  removeAiVisibilityPrompt,
  saveAiVisibilityTracker,
  updateAiVisibilityPrompt,
} from "@/server/features/ai-visibility/aiVisibilityService";
import { startAiVisibilityRun } from "@/server/features/ai-visibility/aiVisibilityRuns";
import { resolveAiEngineSources } from "@/server/lib/seo-data/ai-source";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  addAiVisibilityPromptsSchema,
  aiVisibilityProjectInputSchema,
  getAiVisibilityAnswersSchema,
  removeAiVisibilityPromptSchema,
  saveAiVisibilityTrackerSchema,
  updateAiVisibilityPromptSchema,
} from "@/types/schemas/ai-visibility";

// Every function runs behind requireProjectContext: the middleware resolved
// `projectId` through getAccessibleProject (organization + teammate project
// scope) before the handler, and handlers only ever use `context.projectId`.
// Reads stay open so saved results remain visible; anything that can spend
// provider credits (a run, turning the schedule on) needs the paid plan in
// hosted mode.

export const getAiVisibility = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => aiVisibilityProjectInputSchema.parse(data))
  .handler(({ context }) => getAiVisibilityOverview(context.project));

export const saveAiVisibilitySettings = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => saveAiVisibilityTrackerSchema.parse(data))
  .handler(async ({ data, context }) => {
    if (data.scheduleEnabled) {
      await assertAiSearchPaidPlan(context.organizationId);
    }
    await saveAiVisibilityTracker(context.projectId, data);
    return { ok: true as const };
  });

export const addAiVisibilityPromptsFn = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => addAiVisibilityPromptsSchema.parse(data))
  .handler(({ data, context }) =>
    addAiVisibilityPrompts(context.projectId, data),
  );

export const updateAiVisibilityPromptFn = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => updateAiVisibilityPromptSchema.parse(data))
  .handler(async ({ data, context }) => {
    await updateAiVisibilityPrompt(context.projectId, data);
    return { ok: true as const };
  });

export const removeAiVisibilityPromptFn = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => removeAiVisibilityPromptSchema.parse(data))
  .handler(async ({ data, context }) => {
    await removeAiVisibilityPrompt(context.projectId, data.promptId);
    return { ok: true as const };
  });

export const runAiVisibilityCheck = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => aiVisibilityProjectInputSchema.parse(data))
  .handler(async ({ context }) => {
    await assertAiSearchPaidPlan(context.organizationId);
    return startAiVisibilityRun({
      projectId: context.projectId,
      trigger: "manual",
      workflow: env.AI_VISIBILITY_WORKFLOW,
      sources: await resolveAiEngineSources(context.organizationId),
      customer: {
        userId: context.userId,
        userEmail: context.userEmail,
        organizationId: context.organizationId,
        projectId: context.projectId,
      },
    });
  });

export const getAiVisibilityPromptAnswersFn = createServerFn({
  method: "POST",
})
  .middleware(requireProjectContext)
  .inputValidator((data: unknown) => getAiVisibilityAnswersSchema.parse(data))
  .handler(({ data, context }) =>
    getAiVisibilityPromptAnswers(context.projectId, data.promptId),
  );
