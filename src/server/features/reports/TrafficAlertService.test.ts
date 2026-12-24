import { beforeEach, expect, it, vi } from "vitest";
import type { EmailMessage } from "@/server/email/sender";

const mocks = vi.hoisted(() => ({
  checkTraffic: vi.fn(),
  explain: vi.fn(),
  countSentSince: vi.fn(),
  tryClaim: vi.fn(),
  markSent: vi.fn(),
  release: vi.fn(),
  send: vi.fn<(message: EmailMessage) => Promise<void>>(),
}));

vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscNotConnectedError: class GscNotConnectedError extends Error {},
  isExpectedGrantFailure: () => false,
}));
vi.mock("@/server/features/search-improvement/SearchDropsService", () => ({
  SearchDropsService: {
    checkTraffic: mocks.checkTraffic,
    explainTrafficDrop: mocks.explain,
  },
}));
vi.mock("@/server/features/reports/ReportSubscriptionRepository", () => ({
  ReportSendRepository: {
    countSentSince: mocks.countSentSince,
    tryClaim: mocks.tryClaim,
    markSent: mocks.markSent,
    release: mocks.release,
  },
}));
vi.mock("@/server/features/reports/WeeklyReportService", () => ({
  loadDeliveryContext: async () => ({
    sender: { send: mocks.send },
    origin: "https://app.test",
  }),
}));

const { GscNotConnectedError } =
  await import("@/server/features/gsc/services/GscService");
const { deliverTrafficAlert } = await import("./TrafficAlertService");

const run = (locale: "en" | "vi" = "en") =>
  deliverTrafficAlert({
    now: new Date("2026-12-24T02:00:00Z"),
    subscription: {
      id: "sub",
      targetId: "target",
      projectId: "p1",
      organizationId: "org",
      cadence: "weekly",
      recipientEmail: "to@shop.vn",
      locale,
      enabled: true,
      ownerUserId: "u",
      ownerEmail: "o@shop.vn",
      maxPages: 100,
      unsubscribeToken: "tok",
      lastSentAt: null,
      unsubscribedAt: null,
      createdAt: "",
      updatedAt: "",
    },
    target: {
      id: "target",
      projectId: "p1",
      organizationId: "org",
      origin: "https://shop.vn",
      allowedHostsJson: "[]",
      maxPagesLimit: 100,
      retentionDays: 90,
      indexnowKey: null,
      createdAt: "",
      updatedAt: "",
    },
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.countSentSince.mockResolvedValue(0);
  mocks.tryClaim.mockResolvedValue({ id: "send" });
  mocks.send.mockResolvedValue(undefined);
  mocks.checkTraffic.mockResolvedValue({
    startDate: "2026-12-14",
    endDate: "2026-12-20",
    clicks: 40,
    usualClicks: 100,
  });
  mocks.explain.mockResolvedValue({
    pages: [
      {
        key: "https://shop.vn/<b>giay",
        page: null,
        before: { clicks: 80, impressions: 900, position: 3 },
        after: { clicks: 20, impressions: 850, position: 6 },
        cause: "ranking",
      },
    ],
    queries: [],
  });
});

it("mails the drop once, keyed by the week it describes", async () => {
  expect(await run()).toBe("sent");
  expect(mocks.tryClaim).toHaveBeenCalledWith({
    subscriptionId: "sub",
    kind: "traffic",
    periodKey: "2026-12-20",
  });
  const mail = mocks.send.mock.calls[0]?.[0];
  expect(mail?.subject).toBe("shop.vn: Google clicks down (-60%)");
  expect(mail?.text).toContain("80 -> 20 (Lower position)");
  expect(mail?.text).toContain(
    "https://app.test/p/p1/search-performance?tab=drops",
  );
  expect(mail?.html).not.toContain("<b>giay");
  expect(mocks.markSent).toHaveBeenCalledOnce();

  mocks.countSentSince.mockResolvedValue(1);
  expect(await run()).toBe("skipped");
  expect(mocks.send).toHaveBeenCalledOnce();
});

it("says so when no single page or search explains the drop", async () => {
  mocks.explain.mockResolvedValue({ pages: [], queries: [] });
  expect(await run("vi")).toBe("sent");
  expect(mocks.send.mock.calls[0]?.[0].text).toContain("rải trên nhiều mục");
});

it("never alerts without data, and reopens the week after a failed send", async () => {
  mocks.checkTraffic.mockRejectedValueOnce(new GscNotConnectedError("p1"));
  expect(await run()).toBe("skipped");
  mocks.checkTraffic.mockRejectedValueOnce(new Error("HTTP 500"));
  expect(await run()).toBe("deferred");
  mocks.checkTraffic.mockResolvedValueOnce(null);
  expect(await run()).toBe("skipped");
  expect(mocks.send).not.toHaveBeenCalled();

  mocks.send.mockRejectedValueOnce(new Error("smtp"));
  expect(await run()).toBe("deferred");
  expect(mocks.release).toHaveBeenCalledWith("send");
  expect(mocks.markSent).not.toHaveBeenCalled();
});
