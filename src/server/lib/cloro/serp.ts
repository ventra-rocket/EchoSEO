/**
 * Google organic results from cloro.dev, returned in the same shapes as the
 * DataForSEO SERP module so either can serve a caller.
 */
import { z } from "zod";
import { requestCloro } from "@/server/lib/cloro/client";
import { mapCloroGoogleResultToSerpItems } from "@/server/lib/cloro/serp-mapper";
import {
  buildRankCheckResult,
  SERP_ANALYSIS_DEPTH,
  type fetchLiveSerp,
  type fetchRankCheckSerp,
  type fetchRankCheckTaskResult,
  type PostedRankCheckTask,
  type postRankCheckTasks,
  type RankCheckResult,
  type RankCheckTaskOutcome,
  type SerpLiveItem,
} from "@/server/lib/dataforseo/serp";
import { AppError } from "@/server/lib/errors";
import {
  getIsoCountryCode,
  isSupportedLocationCode,
} from "@/shared/keyword-locations";
import { limitSerpDepth } from "@/shared/serp-source";

function googlePayload(input: {
  keyword: string;
  locationCode: number;
  languageCode: string;
  device?: "desktop" | "mobile";
  depth?: number;
}) {
  if (!isSupportedLocationCode(input.locationCode)) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Unsupported location code ${input.locationCode}`,
    );
  }
  const depth = limitSerpDepth(input.depth ?? SERP_ANALYSIS_DEPTH, "cloro");
  return {
    query: input.keyword,
    country: getIsoCountryCode(input.locationCode),
    hl: input.languageCode,
    device: input.device ?? "desktop",
    pages: Math.max(1, Math.ceil(depth / 10)),
  };
}

function parseCloro<T>(schema: z.ZodType<T>, json: unknown, what: string): T {
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new AppError("INTERNAL_ERROR", `Cloro returned an invalid ${what}`);
  }
  return parsed.data;
}

const liveResponseSchema = z.object({
  success: z.literal(true),
  result: z.unknown(),
});

export async function fetchCloroLiveSerp(
  input: Parameters<typeof fetchLiveSerp>[0],
): Promise<SerpLiveItem[]> {
  const json = await requestCloro(
    "POST",
    "/v1/monitor/google",
    googlePayload(input),
  );
  const { result } = parseCloro(liveResponseSchema, json, "SERP response");
  return mapCloroGoogleResultToSerpItems(result);
}

export async function fetchCloroRankCheck(
  input: Parameters<typeof fetchRankCheckSerp>[0],
): Promise<RankCheckResult> {
  return buildRankCheckResult(input, await fetchCloroLiveSerp(input));
}

const batchResponseSchema = z.object({
  results: z.array(
    z.union([
      z.object({
        success: z.literal(true),
        index: z.number().int(),
        task: z.object({ id: z.string().min(1) }),
      }),
      z.object({ success: z.literal(false), index: z.number().int() }),
    ]),
  ),
});

/** Queues a batch. Rejected entries are left out, so the caller checks them live. */
export async function postCloroRankCheckTasks(
  input: Parameters<typeof postRankCheckTasks>[0],
): Promise<PostedRankCheckTask[]> {
  const json = await requestCloro(
    "POST",
    "/v1/async/task/batch",
    input.tasks.map((task) => ({
      taskType: "GOOGLE",
      payload: googlePayload({ ...input, ...task }),
    })),
  );
  const { results } = parseCloro(batchResponseSchema, json, "batch response");
  const posted = new Map<number, PostedRankCheckTask>();
  for (const entry of results) {
    const task = input.tasks[entry.index];
    if (!entry.success || !task) {
      console.warn("cloro.batch.rejected-entry", JSON.stringify(entry));
      continue;
    }
    posted.set(entry.index, {
      ...task,
      taskId: entry.task.id,
      provider: "cloro",
    });
  }
  return [...posted.values()];
}

const taskResponseSchema = z.object({
  task: z.object({
    status: z.enum(["QUEUED", "PROCESSING", "COMPLETED", "FAILED"]),
  }),
  response: z.unknown().optional(),
});

const failedTaskSchema = z.object({
  error: z.object({ message: z.string() }),
});

const completedTaskSchema = z.object({ result: z.unknown() });

export async function fetchCloroRankCheckTaskResult(
  input: Parameters<typeof fetchRankCheckTaskResult>[0],
): Promise<RankCheckTaskOutcome> {
  const json = await requestCloro(
    "GET",
    `/v1/async/task/${encodeURIComponent(input.taskId)}`,
  );
  const { task, response } = parseCloro(
    taskResponseSchema,
    json,
    "task response",
  );
  if (task.status === "QUEUED" || task.status === "PROCESSING") {
    return { status: "pending" };
  }
  if (task.status === "FAILED") {
    return {
      status: "failed",
      message:
        failedTaskSchema.safeParse(response).data?.error.message ??
        "Cloro task failed",
    };
  }
  const result = completedTaskSchema.safeParse(response).data?.result;
  try {
    return {
      status: "completed",
      result: buildRankCheckResult(
        input,
        mapCloroGoogleResultToSerpItems(result ?? response),
      ),
    };
  } catch (error) {
    // The task is finished, so polling it again would return the same payload.
    return {
      status: "failed",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
