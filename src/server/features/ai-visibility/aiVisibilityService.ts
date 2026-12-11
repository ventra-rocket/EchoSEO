import { sortBy } from "remeda";
import { AppError } from "@/server/lib/errors";
import {
  AI_VISIBILITY_ENGINES,
  AI_VISIBILITY_MAX_PROMPTS,
  AI_VISIBILITY_TREND_RUNS,
  aiVisibilityAnswersPerRun,
  computeNextAiVisibilityCheckAt,
} from "@/shared/ai-visibility";
import type {
  AiVisibilityOverview,
  AiVisibilityPromptAnswer,
  SaveAiVisibilityTrackerInput,
} from "@/types/schemas/ai-visibility";
import { aggregateAiVisibility } from "./aiVisibilityAggregation";
import type { AiVisibilityBrand } from "./aiVisibilityMatching";
import {
  AiVisibilityTrackerRepository as trackers,
  type AiVisibilityTrackerRow,
} from "./repositories/aiVisibilityTrackerRepository";
import { AiVisibilityRunRepository as runs } from "./repositories/aiVisibilityRunRepository";

type ProjectBasics = { id: string; name: string; domain: string | null };

/** The tracker's own brand and competitors as matching inputs. */
export function trackerBrands(tracker: AiVisibilityTrackerRow): {
  brand: AiVisibilityBrand;
  competitors: AiVisibilityBrand[];
} {
  return {
    brand: {
      name: tracker.brandName,
      domain: tracker.brandDomain,
      aliases: tracker.brandAliases,
      own: true,
    },
    competitors: tracker.competitors.map((competitor) => ({
      ...competitor,
      own: false,
    })),
  };
}

/** Settings for a project without a tracker yet, prefilled from the project. */
function defaultTrackerRow(project: ProjectBasics): AiVisibilityTrackerRow {
  const now = new Date().toISOString();
  return {
    id: "",
    projectId: project.id,
    brandName: project.name,
    brandDomain: project.domain ?? "",
    brandAliases: [],
    competitors: [],
    engines: [...AI_VISIBILITY_ENGINES],
    webSearchCountryCode: null,
    scheduleEnabled: false,
    nextCheckAt: null,
    lastSkipReason: null,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Everything the AI visibility page shows for a project: the tracker settings
 * (or defaults), the prompts, the latest run and the aggregated results of
 * the recent runs. A project without a tracker has no prompts or runs yet.
 */
export async function getAiVisibilityOverview(
  project: ProjectBasics,
): Promise<AiVisibilityOverview> {
  const tracker = await trackers.getTracker(project.id);
  const row = tracker ?? defaultTrackerRow(project);
  const [prompts, recentRuns] = await Promise.all([
    trackers.listActivePrompts(project.id),
    runs.listRecentRuns(project.id, AI_VISIBILITY_TREND_RUNS),
  ]);
  const answers = await runs.listAnswersForRuns(recentRuns.map((r) => r.id));
  const completedIds = answers
    .filter((answer) => answer.status === "completed")
    .map((answer) => answer.id);
  const [mentions, citations] = await Promise.all([
    runs.listMentionsForAnswers(completedIds),
    runs.listCitationsForAnswers(completedIds),
  ]);
  const latestRun = recentRuns.at(-1) ?? null;
  return {
    configured: tracker !== null,
    settings: {
      brandName: row.brandName,
      brandDomain: row.brandDomain,
      brandAliases: row.brandAliases,
      competitors: row.competitors,
      engines: row.engines,
      webSearchCountryCode: row.webSearchCountryCode,
      scheduleEnabled: row.scheduleEnabled,
      nextCheckAt: row.nextCheckAt,
      lastSkipReason: row.lastSkipReason,
    },
    promptCount: prompts.length,
    answersPerRun: aiVisibilityAnswersPerRun(
      prompts.length,
      row.engines.length,
    ),
    latestRun: latestRun
      ? {
          id: latestRun.id,
          status: latestRun.status,
          trigger: latestRun.trigger,
          answersTotal: latestRun.answersTotal,
          errorCode: latestRun.errorCode,
          createdAt: latestRun.createdAt,
          completedAt: latestRun.completedAt,
        }
      : null,
    results: aggregateAiVisibility({
      runs: recentRuns,
      prompts,
      answers,
      mentions,
      citations,
      ...trackerBrands(row),
    }),
  };
}

export async function saveAiVisibilityTracker(
  projectId: string,
  input: SaveAiVisibilityTrackerInput,
) {
  const existing = await trackers.getTracker(projectId);
  // Turning the schedule on picks a slot about a week out; keeping it on keeps
  // the existing slot so saving settings never shifts or skips a check.
  const nextCheckAt = input.scheduleEnabled
    ? ((existing?.scheduleEnabled ? existing.nextCheckAt : null) ??
      computeNextAiVisibilityCheckAt())
    : null;
  return trackers.upsertTracker(projectId, {
    brandName: input.brandName,
    brandDomain: input.brandDomain,
    brandAliases: input.brandAliases,
    competitors: input.competitors,
    engines: input.engines,
    webSearchCountryCode: input.webSearchCountryCode,
    scheduleEnabled: input.scheduleEnabled,
    nextCheckAt,
  });
}

async function requireTracker(projectId: string) {
  const tracker = await trackers.getTracker(projectId);
  if (!tracker) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Save the brand settings before adding prompts",
    );
  }
  return tracker;
}

function promptKey(text: string) {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Adds prompts, skipping ones already tracked (case and spacing ignored) and
 * refusing to go past the per-project limit that bounds every run.
 */
export async function addAiVisibilityPrompts(
  projectId: string,
  input: { prompts: string[]; topic: string | null },
) {
  const tracker = await requireTracker(projectId);
  const existing = await trackers.listActivePrompts(projectId);
  const seen = new Set(existing.map((prompt) => promptKey(prompt.text)));
  const fresh: string[] = [];
  for (const text of input.prompts) {
    const key = promptKey(text);
    if (seen.has(key)) continue;
    seen.add(key);
    fresh.push(text.trim().replace(/\s+/g, " "));
  }
  // The cap is enforced by the insert itself, against the count at write
  // time; the read above only finds duplicates.
  const inserted = await trackers.insertPromptsWithinCap(
    projectId,
    fresh.map((text) => ({
      trackerId: tracker.id,
      projectId,
      text,
      topic: input.topic,
    })),
    AI_VISIBILITY_MAX_PROMPTS,
  );
  if (!inserted) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Track at most ${AI_VISIBILITY_MAX_PROMPTS} prompts per project`,
    );
  }
  return { added: fresh.length, skipped: input.prompts.length - fresh.length };
}

/**
 * A topic edit updates the prompt; a text edit archives it and tracks the new
 * text, so stored answers keep pointing at the text they answered.
 */
export async function updateAiVisibilityPrompt(
  projectId: string,
  input: { promptId: string; text: string; topic: string | null },
) {
  const prompt = await trackers.getActivePrompt(projectId, input.promptId);
  if (!prompt) throw new AppError("NOT_FOUND");
  if (promptKey(prompt.text) === promptKey(input.text)) {
    await trackers.updatePromptTopic(projectId, prompt.id, input.topic);
    return;
  }
  const others = await trackers.listActivePrompts(projectId);
  if (
    others.some(
      (other) =>
        other.id !== prompt.id &&
        promptKey(other.text) === promptKey(input.text),
    )
  ) {
    throw new AppError("CONFLICT", "This prompt is already tracked");
  }
  await trackers.replacePrompt(projectId, prompt.id, {
    trackerId: prompt.trackerId,
    projectId,
    text: input.text.trim().replace(/\s+/g, " "),
    topic: input.topic,
  });
}

export async function removeAiVisibilityPrompt(
  projectId: string,
  promptId: string,
) {
  if (!(await trackers.archivePrompt(projectId, promptId))) {
    throw new AppError("NOT_FOUND");
  }
}

const PROMPT_ANSWER_LIMIT = 3 * AI_VISIBILITY_ENGINES.length;

/** The prompt's answers from its last few runs, with citations and brands. */
export async function getAiVisibilityPromptAnswers(
  projectId: string,
  promptId: string,
): Promise<AiVisibilityPromptAnswer[]> {
  const answers = await runs.listPromptAnswers(
    projectId,
    promptId,
    PROMPT_ANSWER_LIMIT,
  );
  const ids = answers
    .filter((answer) => answer.status === "completed")
    .map((answer) => answer.id);
  const [mentions, citations] = await Promise.all([
    runs.listMentionsForAnswers(ids),
    runs.listCitationsForAnswers(ids),
  ]);
  return answers.map((answer) => ({
    ...answer,
    citations: sortBy(
      citations.filter((citation) => citation.answerId === answer.id),
      (citation) => citation.position,
    ).map(({ url, domain, title, position }) => ({
      url,
      domain,
      title,
      position,
    })),
    mentions: mentions
      .filter((mention) => mention.answerId === answer.id)
      .map(({ name, domain, own, mentioned, cited }) => ({
        name,
        domain,
        own,
        mentioned,
        cited,
      })),
  }));
}
