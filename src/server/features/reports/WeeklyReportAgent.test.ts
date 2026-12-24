import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  schedule: vi.fn(),
  getProject: vi.fn(),
  runningStartUrls: vi.fn(),
  startAudit: vi.fn(),
  tryClaim: vi.fn(),
  release: vi.fn(),
  deliverWeeklyReport: vi.fn(),
  deliverTrafficAlert: vi.fn(),
}));

vi.mock("agents", () => ({
  Agent: class {
    name = "target_1";
    env = { AUTH_MODE: "hosted" };
    state: unknown = { pending: null };
    schedule = mocks.schedule;
    setState(state: unknown) {
      this.state = state;
    }
  },
}));
vi.mock("@/server/features/audit/repositories/AuditRepository", () => ({
  AuditRepository: { getRunningStartUrls: mocks.runningStartUrls },
}));
vi.mock("@/server/features/audit/repositories/AuditSnapshotRepository", () => ({
  AuditSnapshotRepository: {
    getSnapshotForAudit: async () => ({ issuesMaterializedAt: "2026-12-21" }),
  },
}));
vi.mock("@/server/features/audit/repositories/AuditTargetRepository", () => ({
  AuditTargetRepository: {
    getById: async () => ({ id: "target_1", origin: "https://example.com" }),
  },
}));
vi.mock("@/server/features/audit/services/AuditService", () => ({
  AuditService: { startAudit: mocks.startAudit },
}));
vi.mock("@/server/features/projects/repositories/ProjectRepository", () => ({
  ProjectRepository: { getProjectById: mocks.getProject },
}));
vi.mock("@/server/features/reports/ReportSubscriptionRepository", () => ({
  ReportSubscriptionRepository: {
    getByTargetId: async () => ({
      id: "sub_1",
      enabled: true,
      projectId: "project_1",
      ownerUserId: "user_1",
    }),
  },
  ReportSendRepository: {
    tryClaim: mocks.tryClaim,
    release: mocks.release,
    attachAudit: vi.fn(),
  },
}));
vi.mock("@/server/features/reports/WeeklyReportService", () => ({
  deliverWeeklyReport: mocks.deliverWeeklyReport,
  deliverCriticalAlert: vi.fn(),
}));
vi.mock("@/server/features/reports/TrafficAlertService", () => ({
  deliverTrafficAlert: mocks.deliverTrafficAlert,
}));

import { WeeklyReportAgent } from "./WeeklyReportAgent";

function createAgent(): WeeklyReportAgent {
  // The mocked base class takes no Durable Object state.
  const agent: unknown = Reflect.construct(WeeklyReportAgent, []);
  if (!(agent instanceof WeeklyReportAgent)) throw new Error("Not an agent");
  return agent;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getProject.mockResolvedValue({ id: "project_1" });
  mocks.runningStartUrls.mockResolvedValue([]);
  mocks.tryClaim.mockResolvedValue({ id: "send_1" });
  mocks.startAudit.mockResolvedValue({ auditId: "audit_1" });
});

it("neither crawls nor mails for an archived project", async () => {
  mocks.getProject.mockResolvedValue(null);
  await createAgent().runWeeklyScan();
  expect(mocks.tryClaim).not.toHaveBeenCalled();
  expect(mocks.startAudit).not.toHaveBeenCalled();
});

it("sends nothing when the project is archived during the crawl", async () => {
  const agent = createAgent();
  await agent.runWeeklyScan();
  mocks.getProject.mockResolvedValue(null);
  await agent.pollScan({ sendId: "send_1", auditId: "audit_1", attempt: 1 });
  expect(mocks.deliverWeeklyReport).not.toHaveBeenCalled();
  expect(mocks.release).toHaveBeenCalledWith("send_1");
});

it("waits for a running crawl of the same site, but not forever", async () => {
  mocks.runningStartUrls.mockResolvedValue(["https://example.com/blog"]);
  await createAgent().runWeeklyScan();
  expect(mocks.startAudit).not.toHaveBeenCalled();
  expect(mocks.tryClaim).not.toHaveBeenCalled();
  expect(mocks.schedule).toHaveBeenCalledWith(1800, "runWeeklyScan", {
    busyRetries: 1,
  });

  await createAgent().runWeeklyScan({ busyRetries: 4 });
  expect(mocks.startAudit).toHaveBeenCalledOnce();
});

it("does not wait for a crawl of another site in the project", async () => {
  mocks.runningStartUrls.mockResolvedValue(["https://shop.example.com/"]);
  await createAgent().runWeeklyScan();
  expect(mocks.startAudit).toHaveBeenCalledOnce();
});

it("gives an older subscription the daily traffic check", async () => {
  await createAgent().runWeeklyScan();
  expect(mocks.schedule).toHaveBeenCalledWith("0 2 * * *", "runTrafficCheck");
});

it("checks traffic daily, but not for an archived project", async () => {
  await createAgent().runTrafficCheck();
  expect(mocks.deliverTrafficAlert).toHaveBeenCalledOnce();

  mocks.getProject.mockResolvedValue(null);
  await createAgent().runTrafficCheck();
  expect(mocks.deliverTrafficAlert).toHaveBeenCalledOnce();
});
