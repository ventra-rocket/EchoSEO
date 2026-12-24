/**
 * The weekly prompt-tracking tick against a real SQLite database: only
 * trackers whose user turned the schedule on and whose slot is due start,
 * each slot advances exactly once, and a tracker that cannot run moves on
 * with the reason recorded instead of spending credits or retrying.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import { aiVisibilityRuns, aiVisibilityTrackers, projects } from "@/db/schema";

const { testDb, credentials, hosted, paid } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  credentials: vi.fn(),
  hosted: vi.fn(),
  paid: vi.fn(),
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
vi.mock("@/server/lib/dataforseo/resolve-credentials", () => ({
  resolveDataforseoCredentials: credentials,
}));
vi.mock("@/server/lib/runtime-env", () => ({
  isHostedServerAuthMode: hosted,
  isHostedAccessOpen: () => Promise.resolve(false),
  getOptionalEnvValue: () => Promise.resolve(undefined),
}));
vi.mock("@/server/billing/subscription", () => ({
  orgMayUsePaidFeatures: paid,
}));

// Dynamic on purpose: the repositories resolve `db` at module scope, after
// the mocks above are installed.
const { runScheduledAiVisibility } = await import("./scheduledAiVisibility");
const service = await import("./aiVisibilityService");

const DUE = "2026-01-01T05:00:00.000Z";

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
const FUTURE = "2999-01-01T05:00:00.000Z";

async function seedTracker(
  harness: FreeCheckTestDb,
  input: {
    projectId: string;
    organizationId?: string;
    nextCheckAt: string | null;
    scheduleEnabled?: boolean;
    prompts?: string[];
  },
) {
  await harness.db.insert(projects).values({
    id: input.projectId,
    organizationId: input.organizationId ?? "org1",
    name: input.projectId,
  });
  await service.saveAiVisibilityTracker(input.projectId, {
    projectId: input.projectId,
    brandName: "Acme",
    brandDomain: "acme.com",
    brandAliases: [],
    competitors: [],
    engines: ["chat_gpt"],
    webSearchCountryCode: null,
    scheduleEnabled: false,
  });
  if (input.prompts?.length) {
    await service.addAiVisibilityPrompts(input.projectId, {
      prompts: input.prompts,
      topic: null,
    });
  }
  await harness.db
    .update(aiVisibilityTrackers)
    .set({
      scheduleEnabled: input.scheduleEnabled ?? true,
      nextCheckAt: input.nextCheckAt,
    })
    .where(eq(aiVisibilityTrackers.projectId, input.projectId));
}

async function tracker(harness: FreeCheckTestDb, projectId: string) {
  const [row] = await harness.db
    .select()
    .from(aiVisibilityTrackers)
    .where(eq(aiVisibilityTrackers.projectId, projectId));
  return row;
}

describe("runScheduledAiVisibility", () => {
  let harness: FreeCheckTestDb;
  const workflow = {
    create: vi.fn((options?: { id?: string }) =>
      Promise.resolve(fakeInstance(options?.id ?? "")),
    ),
  };

  beforeEach(async () => {
    harness = await createFreeCheckTestDb();
    testDb.current = harness.db;
    for (const id of ["org1", "org2"]) {
      await harness.db
        .insert(organization)
        .values({ id, name: id, slug: id, createdAt: new Date() });
    }
    workflow.create.mockClear();
    credentials.mockReset().mockResolvedValue({ apiKey: "k", source: "org" });
    hosted.mockReset().mockResolvedValue(false);
    paid.mockReset().mockResolvedValue(true);
  });

  afterEach(() => {
    harness.raw.close();
    testDb.current = null;
  });

  it("starts due trackers once and moves their slot a week on", async () => {
    await seedTracker(harness, {
      projectId: "due",
      nextCheckAt: DUE,
      prompts: ["best crm"],
    });
    await seedTracker(harness, {
      projectId: "later",
      nextCheckAt: FUTURE,
      prompts: ["best crm"],
    });
    await seedTracker(harness, {
      projectId: "off",
      nextCheckAt: DUE,
      scheduleEnabled: false,
      prompts: ["best crm"],
    });

    await runScheduledAiVisibility({
      AI_VISIBILITY_WORKFLOW: workflow,
    });
    expect(workflow.create).toHaveBeenCalledTimes(1);
    const runs = await harness.db.select().from(aiVisibilityRuns);
    expect(runs).toEqual([
      expect.objectContaining({ projectId: "due", trigger: "scheduled" }),
    ]);
    const advanced = await tracker(harness, "due");
    // Next free weekly slot on the original anchor, never a fresh random time.
    const next = new Date(advanced.nextCheckAt ?? 0).getTime();
    expect(next).toBeGreaterThan(Date.now());
    expect((next - new Date(DUE).getTime()) % (7 * 86_400_000)).toBe(0);
    expect((await tracker(harness, "later")).nextCheckAt).toBe(FUTURE);

    // A second tick finds nothing due: no duplicate paid run.
    await runScheduledAiVisibility({
      AI_VISIBILITY_WORKFLOW: workflow,
    });
    expect(workflow.create).toHaveBeenCalledTimes(1);
  });

  it("skips with a reason when there are no prompts, no key or no plan", async () => {
    await seedTracker(harness, { projectId: "empty", nextCheckAt: DUE });
    await seedTracker(harness, {
      projectId: "nokey",
      organizationId: "org2",
      nextCheckAt: DUE,
      prompts: ["best crm"],
    });
    credentials.mockImplementation((organizationId: string) =>
      Promise.resolve(
        organizationId === "org2"
          ? { apiKey: null, source: "none" }
          : { apiKey: "k", source: "org" },
      ),
    );

    await runScheduledAiVisibility({
      AI_VISIBILITY_WORKFLOW: workflow,
    });
    expect(workflow.create).not.toHaveBeenCalled();
    expect((await tracker(harness, "empty")).lastSkipReason).toBe("no_prompts");
    expect((await tracker(harness, "nokey")).lastSkipReason).toBe(
      "key_missing",
    );
    expect(
      new Date((await tracker(harness, "nokey")).nextCheckAt ?? 0).getTime(),
    ).toBeGreaterThan(Date.now());
  });

  it("requires the paid plan in hosted mode", async () => {
    hosted.mockResolvedValue(true);
    paid.mockResolvedValue(false);
    await seedTracker(harness, {
      projectId: "free",
      nextCheckAt: DUE,
      prompts: ["best crm"],
    });
    await runScheduledAiVisibility({
      AI_VISIBILITY_WORKFLOW: workflow,
    });
    expect(workflow.create).not.toHaveBeenCalled();
    expect((await tracker(harness, "free")).lastSkipReason).toBe(
      "plan_required",
    );
  });

  it("leaves the slot due when a gate cannot be evaluated", async () => {
    credentials.mockRejectedValue(new Error("db down"));
    await seedTracker(harness, {
      projectId: "flaky",
      nextCheckAt: DUE,
      prompts: ["best crm"],
    });
    await runScheduledAiVisibility({
      AI_VISIBILITY_WORKFLOW: workflow,
    });
    expect(workflow.create).not.toHaveBeenCalled();
    expect((await tracker(harness, "flaky")).nextCheckAt).toBe(DUE);
  });
});
