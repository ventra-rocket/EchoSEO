import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteAuditWorkflow } from "./SiteAuditWorkflow";

const repository = vi.hoisted(() => ({
  getAuditForWorkflow: vi.fn(),
  failAudit: vi.fn(),
}));
const runAuditPhases = vi.hoisted(() => vi.fn());
const captureServerEvent = vi.hoisted(() => vi.fn());

vi.mock("cloudflare:workers", () => ({
  // oxlint-disable-next-line typescript-eslint/no-extraneous-class -- stands in for the runtime base class
  WorkflowEntrypoint: class {},
}));
vi.mock("@/server/features/audit/repositories/AuditRepository", () => ({
  AuditRepository: repository,
}));
vi.mock("@/server/workflows/siteAuditWorkflowPhases", () => ({
  runAuditPhases,
}));
vi.mock("@/server/lib/posthog", () => ({ captureServerEvent }));

const payload = {
  auditId: "audit-1",
  billingCustomer: {
    userId: "user-1",
    userEmail: "u@example.com",
    organizationId: "org-1",
    projectId: "project-1",
  },
  projectId: "project-1",
  startUrl: "https://example.com",
  config: { maxPages: 50, lighthouseStrategy: "none" as const },
};

const step = {
  do: async <T>(_name: string, callback: () => Promise<T> | T) => callback(),
};

async function runWith(statusWhenFailing: "running" | "completed") {
  repository.getAuditForWorkflow
    .mockResolvedValueOnce({ projectId: "project-1", status: "running" })
    .mockResolvedValue({
      projectId: "project-1",
      status: statusWhenFailing,
      pagesCrawled: 12,
      pagesTotal: 12,
    });
  runAuditPhases.mockRejectedValue(new Error("notify step lost"));
  // `WorkflowEntrypoint` is mocked to an empty class and `run` reads only the
  // event's payload and instanceId and the step's `do`, so a bare prototype
  // instance with partial fakes exercises it.
  // oxlint-disable-next-line typescript-eslint/no-unsafe-assignment -- Object.create on the class prototype
  const workflow: SiteAuditWorkflow = Object.create(
    SiteAuditWorkflow.prototype,
  );
  // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion -- partial WorkflowEvent/WorkflowStep fakes
  const args = [
    { payload, instanceId: "audit-1" },
    step,
  ] as unknown as Parameters<typeof workflow.run>;
  await expect(workflow.run(...args)).rejects.toThrow("notify step lost");
}

describe("SiteAuditWorkflow failure handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks a running audit failed when a phase throws", async () => {
    await runWith("running");

    expect(repository.failAudit).toHaveBeenCalledWith(
      "audit-1",
      "audit-1",
      "notify step lost",
    );
    expect(captureServerEvent).toHaveBeenCalledTimes(1);
  });

  it("leaves an audit that already completed alone", async () => {
    // Finalize seals and completes the crawl before materialization and the
    // report notification run; a throw after that point is not a failed crawl.
    await runWith("completed");

    expect(repository.failAudit).not.toHaveBeenCalled();
    expect(captureServerEvent).not.toHaveBeenCalled();
  });
});
