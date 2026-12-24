import { z } from "zod";
import {
  AI_VISIBILITY_ENGINES,
  AI_VISIBILITY_MAX_ALIASES,
  AI_VISIBILITY_MAX_COMPETITORS,
  AI_VISIBILITY_MAX_PROMPT_LENGTH,
  AI_VISIBILITY_MAX_PROMPTS,
  AI_VISIBILITY_MAX_TOPIC_LENGTH,
} from "@/shared/ai-visibility";
import type { AiAnswerSource } from "@/shared/ai-answer-source";
import { webSearchCountryCodeSchema } from "@/types/schemas/ai-search";
import { domainField } from "@/types/schemas/domain";

const projectIdField = z.string().min(1);

export const aiVisibilityEngineSchema = z.enum(AI_VISIBILITY_ENGINES);

const brandNameField = z.string().trim().min(2).max(100);
const aliasesField = z
  .array(z.string().trim().min(2).max(100))
  .max(AI_VISIBILITY_MAX_ALIASES)
  .default([]);

const competitorSchema = z.object({
  name: brandNameField,
  domain: domainField,
  aliases: aliasesField,
});

export const aiVisibilityProjectInputSchema = z.object({
  projectId: projectIdField,
});

export const saveAiVisibilityTrackerSchema = z
  .object({
    projectId: projectIdField,
    brandName: brandNameField,
    brandDomain: domainField,
    brandAliases: aliasesField,
    competitors: z
      .array(competitorSchema)
      .max(AI_VISIBILITY_MAX_COMPETITORS)
      .default([]),
    engines: z
      .array(aiVisibilityEngineSchema)
      .min(1)
      .max(AI_VISIBILITY_ENGINES.length),
    webSearchCountryCode: webSearchCountryCodeSchema.nullable().default(null),
    scheduleEnabled: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    // Mention rows are unique per answer and domain, and a competitor sharing
    // the brand's domain would count the brand's own citations as theirs.
    const seen = new Set([value.brandDomain]);
    value.competitors.forEach((competitor, index) => {
      if (seen.has(competitor.domain)) {
        ctx.addIssue({
          code: "custom",
          path: ["competitors", index, "domain"],
          message: "Each brand needs its own domain",
        });
      }
      seen.add(competitor.domain);
    });
  })
  .transform((value) => ({
    ...value,
    engines: Array.from(new Set(value.engines)),
  }));

export type SaveAiVisibilityTrackerInput = z.infer<
  typeof saveAiVisibilityTrackerSchema
>;

const promptTextField = z
  .string()
  .trim()
  .min(3)
  .max(AI_VISIBILITY_MAX_PROMPT_LENGTH);
const topicField = z
  .string()
  .trim()
  .max(AI_VISIBILITY_MAX_TOPIC_LENGTH)
  .transform((value) => (value.length > 0 ? value : null));

export const addAiVisibilityPromptsSchema = z.object({
  projectId: projectIdField,
  prompts: z.array(promptTextField).min(1).max(AI_VISIBILITY_MAX_PROMPTS),
  topic: topicField.nullable().default(null),
});

export const updateAiVisibilityPromptSchema = z.object({
  projectId: projectIdField,
  promptId: z.string().min(1),
  text: promptTextField,
  topic: topicField.nullable(),
});

export const removeAiVisibilityPromptSchema = z.object({
  projectId: projectIdField,
  promptId: z.string().min(1),
});

export const getAiVisibilityAnswersSchema = z.object({
  projectId: projectIdField,
  promptId: z.string().min(1),
});

// ---------------------------------------------------------------------------
// Results (server → client)
// ---------------------------------------------------------------------------

export type AiVisibilityEngineValue = z.infer<typeof aiVisibilityEngineSchema>;
export type AiVisibilityRunStatus =
  | "queued"
  | "running"
  | "completed"
  | "partial"
  | "failed";
export type AiVisibilityAnswerStatus =
  | "pending"
  | "completed"
  | "not_shown"
  | "failed";

export type AiVisibilityRate = {
  completed: number;
  mentioned: number;
  /** Percentage 0–100, null when no answer completed. */
  rate: number | null;
};

export type AiVisibilityTrendPoint = {
  runId: string;
  createdAt: string;
  status: AiVisibilityRunStatus;
  overall: AiVisibilityRate;
  byEngine: Partial<Record<AiVisibilityEngineValue, AiVisibilityRate>>;
};

export type AiVisibilityPromptEngineCell = AiVisibilityRate & {
  /** The prompt's answer from this engine in the latest run that asked it. */
  latest:
    | "mentioned"
    | "not_mentioned"
    | "not_shown"
    | "failed"
    | "pending"
    | null;
};

export type AiVisibilityPromptRow = {
  promptId: string;
  text: string;
  topic: string | null;
  branded: boolean;
  engines: Partial<
    Record<AiVisibilityEngineValue, AiVisibilityPromptEngineCell>
  >;
  overall: AiVisibilityRate;
  /** Competitors the latest answers name. */
  competitorsNamed: string[];
};

export type AiVisibilityShareRow = {
  name: string;
  domain: string;
  own: boolean;
  /** Completed answers that mention the brand. */
  mentions: number;
  /** Answers citing a page on the brand's domain. */
  citedAnswers: number;
  /** Share of all brand mentions, 0–100; null when nobody was mentioned. */
  sharePct: number | null;
};

export type AiVisibilityCitedDomainRow = {
  domain: string;
  citations: number;
  answers: number;
  /** Own brand, a competitor's name, or null for a third-party site. */
  brand: { name: string; own: boolean } | null;
};

export type AiVisibilityResults = {
  trend: AiVisibilityTrendPoint[];
  prompts: AiVisibilityPromptRow[];
  share: AiVisibilityShareRow[];
  citedDomains: AiVisibilityCitedDomainRow[];
  overall: AiVisibilityRate;
};

/** What the settings form submits (before schema defaults and transforms). */
export type AiVisibilitySettingsInput = z.input<
  typeof saveAiVisibilityTrackerSchema
>;

export type AiVisibilitySkipReasonValue =
  | "no_prompts"
  | "plan_required"
  | "key_missing";

export type AiVisibilitySettings = {
  brandName: string;
  brandDomain: string;
  brandAliases: string[];
  competitors: { name: string; domain: string; aliases: string[] }[];
  engines: AiVisibilityEngineValue[];
  webSearchCountryCode: string | null;
  scheduleEnabled: boolean;
  nextCheckAt: string | null;
  lastSkipReason: string | null;
};

export type AiVisibilityRunSummary = {
  id: string;
  status: AiVisibilityRunStatus;
  trigger: "manual" | "scheduled";
  answersTotal: number;
  errorCode: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type AiVisibilityOverview = {
  /** False until the brand settings are saved; settings are then defaults. */
  configured: boolean;
  settings: AiVisibilitySettings;
  promptCount: number;
  latestRun: AiVisibilityRunSummary | null;
  results: AiVisibilityResults;
};

export type AiVisibilityPromptAnswer = {
  id: string;
  runId: string;
  runCreatedAt: string;
  engine: AiVisibilityEngineValue;
  status: AiVisibilityAnswerStatus;
  /** Which service asked the engine; null on answers saved before it was kept. */
  source: AiAnswerSource | null;
  answerText: string | null;
  modelName: string | null;
  errorCode: string | null;
  collectedAt: string | null;
  citations: {
    url: string;
    domain: string;
    title: string | null;
    position: number;
  }[];
  mentions: {
    name: string;
    domain: string;
    own: boolean;
    mentioned: boolean;
    cited: boolean;
  }[];
};
