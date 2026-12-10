/**
 * Chosen run times against a real SQLite database: the pick is stored and
 * drives the next check, configs without a pick keep their UTC anchor, and an
 * unrelated edit never reshuffles a schedule.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import { projects, rankTrackingConfigs } from "@/db/schema";

const { testDb } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));

// Dynamic on purpose, as in the sibling service tests: the service resolves
// `db` at module scope, so the vi.mock above has to be installed first.
const { RankTrackingService } = await import("./RankTrackingService");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CONFIG_ID = "22222222-2222-4222-8222-222222222222";
const NOW = "2026-03-07T15:00:00.000Z"; // Saturday 10:00 in New York (EST)

async function readConfig(harness: FreeCheckTestDb, id = CONFIG_ID) {
  const rows = await harness.db.select().from(rankTrackingConfigs);
  return rows.find((row) => row.id === id);
}

describe("RankTrackingService — chosen run times", () => {
  let harness: FreeCheckTestDb;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(NOW));
    harness = await createFreeCheckTestDb();
    testDb.current = harness.db;
    await harness.db.insert(organization).values({
      id: "org1",
      name: "Org",
      slug: "org-1",
      createdAt: new Date(),
    });
    await harness.db.insert(projects).values({
      id: PROJECT_ID,
      organizationId: "org1",
      name: "Project",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    harness.raw.close();
    testDb.current = null;
  });

  async function seedLegacyConfig(nextCheckAt = "2026-03-09T05:17:00.000Z") {
    await harness.db.insert(rankTrackingConfigs).values({
      id: CONFIG_ID,
      projectId: PROJECT_ID,
      domain: "example.com",
      serpDepth: 40,
      scheduleInterval: "weekly",
      scheduledEnabled: true,
      nextCheckAt,
    });
  }

  it("stores a pick on create and schedules its next local occurrence", async () => {
    const { configId } = await RankTrackingService.createConfig({
      projectId: PROJECT_ID,
      domain: "example.com",
      serpDepth: 40,
      scheduleInterval: "weekly",
      scheduleTime: {
        weekday: 1,
        hour: 9,
        minute: 30,
        timeZone: "America/New_York",
      },
    });

    const config = await readConfig(harness, configId);
    expect(config).toMatchObject({
      scheduleWeekday: 1,
      scheduleHour: 9,
      scheduleMinute: 30,
      scheduleTimeZone: "America/New_York",
      // Monday after the DST change: 09:30 EDT.
      nextCheckAt: "2026-03-09T13:30:00.000Z",
    });
  });

  it("leaves a tracker created without a pick on the old random UTC time", async () => {
    const { configId } = await RankTrackingService.createConfig({
      projectId: PROJECT_ID,
      domain: "example.com",
      serpDepth: 40,
      scheduleInterval: "daily",
    });

    const config = await readConfig(harness, configId);
    expect(config?.scheduleHour).toBeNull();
    expect(config?.scheduleTimeZone).toBeNull();
    const hour = new Date(config?.nextCheckAt ?? "").getUTCHours();
    expect(hour).toBeGreaterThanOrEqual(4);
    expect(hour).toBeLessThan(10);
  });

  it("keeps an existing schedule when the form resends the same interval", async () => {
    await seedLegacyConfig();

    await RankTrackingService.updateConfig(CONFIG_ID, PROJECT_ID, {
      devices: "desktop",
      scheduleInterval: "weekly",
    });

    const config = await readConfig(harness);
    expect(config?.nextCheckAt).toBe("2026-03-09T05:17:00.000Z");
    expect(config?.scheduleHour).toBeNull();
  });

  it("moves an existing tracker onto a newly chosen time", async () => {
    await seedLegacyConfig();

    await RankTrackingService.updateConfig(CONFIG_ID, PROJECT_ID, {
      scheduleInterval: "weekly",
      scheduleTime: {
        weekday: 6,
        hour: 20,
        minute: 0,
        timeZone: "America/New_York",
      },
    });

    const config = await readConfig(harness);
    // Saturday 20:00 EST, later today.
    expect(config?.nextCheckAt).toBe("2026-03-08T01:00:00.000Z");
    expect(config?.scheduleWeekday).toBe(6);
  });

  it("keeps the chosen time when only the interval changes", async () => {
    await seedLegacyConfig();
    await RankTrackingService.updateConfig(CONFIG_ID, PROJECT_ID, {
      scheduleTime: {
        weekday: 1,
        hour: 9,
        minute: 0,
        timeZone: "America/New_York",
      },
    });

    await RankTrackingService.updateConfig(CONFIG_ID, PROJECT_ID, {
      scheduleInterval: "daily",
    });

    // Sunday 09:00 EDT: the first daily occurrence.
    expect((await readConfig(harness))?.nextCheckAt).toBe(
      "2026-03-08T13:00:00.000Z",
    );
  });

  it("refuses a weekly time without a day, and a time on a manual tracker", async () => {
    await seedLegacyConfig();

    await expect(
      RankTrackingService.updateConfig(CONFIG_ID, PROJECT_ID, {
        scheduleTime: { hour: 9, minute: 0, timeZone: "UTC" },
      }),
    ).rejects.toThrow(/day of the week/);
    await expect(
      RankTrackingService.updateConfig(CONFIG_ID, PROJECT_ID, {
        scheduleInterval: "manual",
        scheduleTime: { hour: 9, minute: 0, timeZone: "UTC" },
      }),
    ).rejects.toThrow(/daily, weekly, or monthly/);
    expect((await readConfig(harness))?.nextCheckAt).toBe(
      "2026-03-09T05:17:00.000Z",
    );
  });
});
