/* eslint-disable max-lines */
/**
 * Prompt tracking against a real SQLite database: project scoping of every
 * prompt and answer read/write, the one-active-run guard, stale-run recovery,
 * and how a run collects answers when an engine or the account fails.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import { eq } from "drizzle-orm";
import {
  aiVisibilityAnswers,
  aiVisibilityCitations,
  aiVisibilityPrompts,
  aiVisibilityRuns,
  aiVisibilityTrackers,
  projects,
} from "@/db/schema";
import { AppError } from "@/server/lib/errors";
import type { AiAnswer } from "@/server/lib/seo-data/ai-answer";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import type { AiVisibilityEngine } from "@/shared/ai-visibility";
import type { AiVisibilityWorkflowStarter } from "./aiVisibilityRuns";

const { testDb, askEngine, engineSources } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  askEngine: vi.fn(),
  engineSources: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("cloudflare:workflows", () => ({
  NonRetryableError: class NonRetryableError extends Error {},
}));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));
vi.mock("@/server/lib/seo-data", () => ({
  createSeoDataProvider: () => ({ aiSearch: { answer: askEngine } }),
}));
vi.mock("@/server/lib/seo-data/ai-source", () => ({
  resolveAiEngineSources: engineSources,
}));

// Dynamic on purpose, like the other repository suites: the repositories
// resolve `db` at module scope, after the mocks above are installed.
const service = await import("./aiVisibilityService");
const {
  collectAiVisibilityBatch,
  prepareAiVisibilityRun,
  startAiVisibilityRun,
} = await import("./aiVisibilityRuns");
const { AiVisibilityRunRepository } =
  await import("./repositories/aiVisibilityRunRepository");

const PROJECT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROJECT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const customer = {
  userId: "u1",
  userEmail: "u1@example.com",
  organizationId: "org1",
};

function settings(engines: AiVisibilityEngine[] = ["chat_gpt", "claude"]) {
  return {
    projectId: "ignored",
    brandName: "Acme",
    brandDomain: "acme.com",
    brandAliases: [],
    competitors: [{ name: "Globex", domain: "globex.com", aliases: [] }],
    engines,
    webSearchCountryCode: null,
    scheduleEnabled: false,
  };
}

function fakeInstance(id: string): WorkflowInstance {
  return {
    id,
    pause: () => Promise.resolve(),
    resume: () => Promise.resolve(),
    terminate: () => Promise.resolve(),
    restart: () => Promise.resolve(),
    status: () => Promise.resolve({ status: "queued" }),
    sendEvent: () => Promise.resolve(),
  };
}

function workflow() {
  return {
    create: vi.fn((options?: { id?: string }) =>
      Promise.resolve(fakeInstance(options?.id ?? "")),
    ),
  };
}

const SOURCES: AiEngineSources = {
  chat_gpt: "cloro",
  claude: "openrouter",
  google_ai_overview: "cloro",
};

function answerFor(text: string): AiAnswer {
  return {
    shown: true,
    text,
    plainText: text,
    modelName: "gpt-5",
    citations: [
      { url: "https://acme.com/", domain: "acme.com", title: "Acme" },
    ],
    fanOutQueries: [],
    webSearch: true,
    outputTokens: null,
  };
}

async function setUpProject(projectId: string, prompts: string[]) {
  await service.saveAiVisibilityTracker(projectId, settings());
  await service.addAiVisibilityPrompts(projectId, { prompts, topic: null });
}

async function start(
  projectId: string,
  wf: AiVisibilityWorkflowStarter = workflow(),
) {
  return startAiVisibilityRun({
    projectId,
    trigger: "manual",
    workflow: wf,
    sources: SOURCES,
    customer: { ...customer, projectId },
  });
}

let harness: FreeCheckTestDb;

beforeEach(async () => {
  harness = await createFreeCheckTestDb();
  testDb.current = harness.db;
  await harness.db.insert(organization).values({
    id: "org1",
    name: "Org",
    slug: "org-1",
    createdAt: new Date(),
  });
  await harness.db.insert(projects).values([
    { id: PROJECT_A, organizationId: "org1", name: "A", domain: "acme.com" },
    { id: PROJECT_B, organizationId: "org1", name: "B", domain: "b.com" },
  ]);
  askEngine.mockReset();
  engineSources.mockResolvedValue(SOURCES);
});

afterEach(() => {
  harness.raw.close();
  testDb.current = null;
});

describe("project scoping", () => {
  it("never edits, removes or reads another project's prompt", async () => {
    await setUpProject(PROJECT_A, ["best crm"]);
    await setUpProject(PROJECT_B, ["best erp"]);
    const overviewB = await service.getAiVisibilityOverview({
      id: PROJECT_B,
      name: "B",
      domain: "b.com",
    });
    const foreignId = overviewB.results.prompts[0].promptId;

    await expect(
      service.updateAiVisibilityPrompt(PROJECT_A, {
        promptId: foreignId,
        text: "hijacked",
        topic: null,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      service.removeAiVisibilityPrompt(PROJECT_A, foreignId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await start(PROJECT_B);
    expect(
      await service.getAiVisibilityPromptAnswers(PROJECT_A, foreignId),
    ).toEqual([]);
    expect(
      await service.getAiVisibilityPromptAnswers(PROJECT_B, foreignId),
    ).toHaveLength(2);

    const overviewA = await service.getAiVisibilityOverview({
      id: PROJECT_A,
      name: "A",
      domain: "acme.com",
    });
    expect(overviewA.results.prompts.map((p) => p.text)).toEqual(["best crm"]);
    expect(overviewA.latestRun).toBeNull();
  });

  it("refuses prompts before the brand is saved and past the limit", async () => {
    await expect(
      service.addAiVisibilityPrompts(PROJECT_A, {
        prompts: ["x prompt"],
        topic: null,
      }),
    ).rejects.toBeInstanceOf(AppError);
    await service.saveAiVisibilityTracker(PROJECT_A, settings());
    const result = await service.addAiVisibilityPrompts(PROJECT_A, {
      prompts: ["Best  CRM", "best crm"],
      topic: null,
    });
    expect(result).toEqual({ added: 1, skipped: 1 });
    await expect(
      service.addAiVisibilityPrompts(PROJECT_A, {
        prompts: Array.from({ length: 25 }, (_, i) => `prompt ${i}`),
        topic: null,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("starting a run", () => {
  it("creates one pending answer per prompt and engine and starts the workflow", async () => {
    await setUpProject(PROJECT_A, ["best crm", "top crm tools"]);
    const wf = workflow();
    const result = await start(PROJECT_A, wf);
    expect(result.ok).toBe(true);
    const answers = await harness.db.select().from(aiVisibilityAnswers);
    expect(answers).toHaveLength(4);
    expect(answers.every((row) => row.status === "pending")).toBe(true);
    const runId = result.ok ? result.runId : "";
    expect(wf.create).toHaveBeenCalledTimes(1);
    expect(wf.create.mock.calls[0][0]).toMatchObject({
      id: runId,
      params: { runId },
    });
  });

  it("asks only the engines that have a source, and none without any", async () => {
    await service.saveAiVisibilityTracker(
      PROJECT_A,
      settings(["chat_gpt", "perplexity"]),
    );
    await service.addAiVisibilityPrompts(PROJECT_A, {
      prompts: ["best crm"],
      topic: null,
    });
    await expect(
      startAiVisibilityRun({
        projectId: PROJECT_A,
        trigger: "manual",
        workflow: workflow(),
        sources: { claude: "openrouter" },
        customer,
      }),
    ).rejects.toMatchObject({ code: "AI_SOURCE_MISSING" });
    expect(await harness.db.select().from(aiVisibilityRuns)).toEqual([]);

    await start(PROJECT_A);
    const answers = await harness.db.select().from(aiVisibilityAnswers);
    expect(answers.map((row) => row.engine)).toEqual(["chat_gpt"]);
  });

  it("reports the run already in flight instead of starting a second", async () => {
    await setUpProject(PROJECT_A, ["best crm"]);
    const first = await start(PROJECT_A);
    const wf = workflow();
    const second = await start(PROJECT_A, wf);
    expect(second).toEqual({
      ok: false,
      reason: "already_running",
      blockingRunId: first.ok ? first.runId : null,
    });
    expect(wf.create).not.toHaveBeenCalled();
  });

  it("fails a run whose workflow died long ago and starts a new one", async () => {
    await setUpProject(PROJECT_A, ["best crm"]);
    const stale = await start(PROJECT_A);
    await harness.db
      .update(aiVisibilityRuns)
      .set({ createdAt: "2020-01-01T00:00:00.000Z" });
    const fresh = await start(PROJECT_A);
    expect(fresh.ok).toBe(true);
    const staleRow = await AiVisibilityRunRepository.getRun(
      stale.ok ? stale.runId : "",
    );
    expect(staleRow).toMatchObject({
      status: "failed",
      errorCode: "STALE_RUN",
    });
  });

  it("frees the slot when the workflow cannot start", async () => {
    await setUpProject(PROJECT_A, ["best crm"]);
    const broken = { create: vi.fn().mockRejectedValue(new Error("down")) };
    await expect(start(PROJECT_A, broken)).rejects.toThrow("down");
    expect((await start(PROJECT_A)).ok).toBe(true);
  });
});

describe("collecting answers", () => {
  async function preparedRun(prompts: string[]) {
    await setUpProject(PROJECT_A, prompts);
    const started = await start(PROJECT_A);
    const runId = started.ok ? started.runId : "";
    const batches = await prepareAiVisibilityRun(runId);
    return { runId, tasks: batches.flat() };
  }

  it("saves good answers, fails a broken engine's, and records a partial run", async () => {
    const { runId, tasks } = await preparedRun(["best crm"]);
    askEngine.mockImplementation((source: string) =>
      source === "openrouter"
        ? Promise.reject(new AppError("UPSTREAM_UNAVAILABLE"))
        : Promise.resolve(answerFor("Acme and Globex are good.")),
    );

    await collectAiVisibilityBatch(runId, customer, tasks);
    // Never retried: one call per answer.
    expect(askEngine).toHaveBeenCalledTimes(2);
    expect(await AiVisibilityRunRepository.finalizeRun(runId)).toBe("partial");

    const overview = await service.getAiVisibilityOverview({
      id: PROJECT_A,
      name: "A",
      domain: "acme.com",
    });
    expect(overview.results.prompts[0].engines).toMatchObject({
      chat_gpt: { latest: "mentioned", rate: 100 },
      claude: { latest: "failed", rate: null },
    });
    expect(overview.results.citedDomains[0]).toMatchObject({
      domain: "acme.com",
      brand: { own: true },
    });
  });

  it("stops asking a source that refuses the account, and only that one", async () => {
    const { runId, tasks } = await preparedRun(["p one", "p two", "p three"]);
    askEngine.mockImplementation((source: string) =>
      source === "cloro"
        ? Promise.reject(new AppError("DATA_SOURCE_REJECTED"))
        : Promise.resolve(answerFor("Acme is good.")),
    );

    // One batch with a single ChatGPT task: the later ones are failed too.
    const chatGpt = tasks.filter((task) => task.engine === "chat_gpt");
    await collectAiVisibilityBatch(runId, customer, [chatGpt[0]]);
    expect(askEngine).toHaveBeenCalledTimes(1);
    await collectAiVisibilityBatch(runId, customer, tasks);
    expect(askEngine).toHaveBeenCalledTimes(1 + 3);

    const rows = await harness.db.select().from(aiVisibilityAnswers);
    for (const row of rows) {
      expect(row).toMatchObject(
        row.engine === "chat_gpt"
          ? { status: "failed", errorCode: "DATA_SOURCE_REJECTED" }
          : { status: "completed", source: "openrouter" },
      );
    }
    expect(await AiVisibilityRunRepository.finalizeRun(runId)).toBe("partial");
  });

  it("keeps a search without AI Overview out of the mention rate", async () => {
    await service.saveAiVisibilityTracker(
      PROJECT_A,
      settings(["chat_gpt", "google_ai_overview"]),
    );
    await service.addAiVisibilityPrompts(PROJECT_A, {
      prompts: ["best crm"],
      topic: null,
    });
    const started = await start(PROJECT_A);
    const runId = started.ok ? started.runId : "";
    const tasks = (await prepareAiVisibilityRun(runId)).flat();
    askEngine.mockImplementation((_source, { engine }: { engine: string }) =>
      Promise.resolve(
        engine === "chat_gpt"
          ? answerFor("Acme is good.")
          : { ...answerFor(""), shown: false, citations: [] },
      ),
    );
    await collectAiVisibilityBatch(runId, customer, tasks);

    expect(await AiVisibilityRunRepository.finalizeRun(runId)).toBe(
      "completed",
    );
    const { results } = await service.getAiVisibilityOverview({
      id: PROJECT_A,
      name: "A",
      domain: "acme.com",
    });
    expect(results.overall).toEqual({
      completed: 1,
      mentioned: 1,
      rate: 100,
    });
    expect(results.prompts[0].engines.google_ai_overview).toMatchObject({
      latest: "not_shown",
      rate: null,
    });
  });

  it("never overwrites an answer that was already saved", async () => {
    const { tasks } = await preparedRun(["best crm"]);
    const save = {
      answerId: tasks[0].answerId,
      source: "cloro" as const,
      status: "completed" as const,
      answerText: "first",
      modelName: null,
      citations: [],
      matches: [],
    };
    expect(await AiVisibilityRunRepository.saveAnswer(save)).toBe(true);
    expect(
      await AiVisibilityRunRepository.saveAnswer({
        ...save,
        answerText: "second",
      }),
    ).toBe(false);
    const rows = await harness.db.select().from(aiVisibilityAnswers);
    expect(rows.find((row) => row.id === save.answerId)?.answerText).toBe(
      "first",
    );
  });

  it("does not resurrect a run that was failed before it started", async () => {
    await setUpProject(PROJECT_A, ["best crm"]);
    const started = await start(PROJECT_A);
    const runId = started.ok ? started.runId : "";
    await AiVisibilityRunRepository.failRunIfActive(runId, "STALE_RUN");
    await expect(prepareAiVisibilityRun(runId)).rejects.toThrow("is failed");
  });

  it("lets a retried prepare continue a run that is already running", async () => {
    await setUpProject(PROJECT_A, ["best crm"]);
    const started = await start(PROJECT_A);
    const runId = started.ok ? started.runId : "";
    const first = await prepareAiVisibilityRun(runId);
    expect(await prepareAiVisibilityRun(runId)).toEqual(first);
  });

  it("makes no paid call for answers an earlier execution already saved", async () => {
    const { runId, tasks } = await preparedRun(["p one", "p two"]);
    askEngine.mockResolvedValue(answerFor("Acme is good."));
    const [saved, ...rest] = tasks;
    await collectAiVisibilityBatch(runId, customer, [saved]);
    expect(askEngine).toHaveBeenCalledTimes(1);

    // The engine re-runs the whole step: only the unsaved answers are bought.
    askEngine.mockClear();
    await collectAiVisibilityBatch(runId, customer, tasks);
    expect(askEngine).toHaveBeenCalledTimes(rest.length);
    askEngine.mockClear();
    await collectAiVisibilityBatch(runId, customer, tasks);
    expect(askEngine).not.toHaveBeenCalled();
  });

  it("leaves an answer uncompleted when saving its evidence fails", async () => {
    const { tasks } = await preparedRun(["best crm"]);
    const match = {
      name: "Acme",
      domain: "acme.com",
      own: true,
      mentioned: true,
      cited: false,
      firstMention: 0,
    };
    // Two rows for one brand violate the per-answer brand index.
    await expect(
      AiVisibilityRunRepository.saveAnswer({
        answerId: tasks[0].answerId,
        source: "cloro",
        status: "completed",
        answerText: "Acme",
        modelName: null,
        citations: [
          {
            url: "https://acme.com/",
            domain: "acme.com",
            title: null,
            position: 1,
          },
        ],
        matches: [match, match],
      }),
    ).rejects.toThrow();
    const [row] = await harness.db
      .select()
      .from(aiVisibilityAnswers)
      .where(eq(aiVisibilityAnswers.id, tasks[0].answerId));
    expect(row.status).toBe("pending");
    expect(await harness.db.select().from(aiVisibilityCitations)).toEqual([]);
  });
});

describe("atomic writes", () => {
  it("leaves no blocking run when its answers cannot be inserted", async () => {
    await setUpProject(PROJECT_A, ["best crm"]);
    const overview = await service.getAiVisibilityOverview({
      id: PROJECT_A,
      name: "A",
      domain: "acme.com",
    });
    const tracker = await harness.db.select().from(aiVisibilityTrackers);
    await expect(
      AiVisibilityRunRepository.tryCreateRun({
        runId: "r-broken",
        trackerId: tracker[0].id,
        projectId: PROJECT_A,
        trigger: "manual",
        // A prompt that does not exist breaks the answer insert.
        answers: [{ promptId: "missing", engine: "chat_gpt" }],
      }),
    ).rejects.toThrow();
    expect(await harness.db.select().from(aiVisibilityRuns)).toEqual([]);
    expect(overview.results.prompts).toHaveLength(1);
    expect((await start(PROJECT_A)).ok).toBe(true);
  });

  it("never lets concurrent adds pass the prompt cap", async () => {
    await service.saveAiVisibilityTracker(PROJECT_A, settings());
    const batch = (prefix: string) =>
      service.addAiVisibilityPrompts(PROJECT_A, {
        prompts: Array.from({ length: 13 }, (_, i) => `${prefix} prompt ${i}`),
        topic: null,
      });
    const outcomes = await Promise.allSettled([batch("a"), batch("b")]);
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const active = await harness.db
      .select()
      .from(aiVisibilityPrompts)
      .where(eq(aiVisibilityPrompts.projectId, PROJECT_A));
    expect(active).toHaveLength(13);
  });
});
