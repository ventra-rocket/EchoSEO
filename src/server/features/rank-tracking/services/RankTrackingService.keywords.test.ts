/**
 * Adding tracked keywords, against a real SQLite database.
 *
 * A keyword is lowercased with its tracker's language, so Turkish "İ" and "I"
 * become the letters Turkish searchers type; a match-case keyword is stored as
 * typed and tracked separately; and a keyword stored by the older locale-free
 * lowercasing must not be re-added as a twin. The automatic check after adding
 * yields to an armed scheduled check due within the hour.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFreeCheckTestDb,
  type FreeCheckTestDb,
} from "@/server/services/seo-check/__tests__/free-check-test-db";
import { organization } from "@/db/better-auth-schema";
import {
  projects,
  rankTrackingConfigs,
  rankTrackingKeywords,
} from "@/db/schema";

const { testDb, keywordOverview } = vi.hoisted(() => ({
  testDb: { current: null } as { current: unknown },
  keywordOverview: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));
vi.mock("@/server/lib/seo-data", () => ({
  createSeoDataProvider: () => ({ labs: { keywordOverview } }),
}));

// Dynamic on purpose: the service resolves `db` at module scope, so the
// vi.mock above has to be installed before this module evaluates.
const { RankTrackingService } = await import("./RankTrackingService");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CONFIG_ID = "config-1";

async function seedConfig(
  harness: FreeCheckTestDb,
  overrides: Partial<typeof rankTrackingConfigs.$inferInsert> = {},
) {
  await harness.db.insert(rankTrackingConfigs).values({
    id: CONFIG_ID,
    projectId: PROJECT_ID,
    domain: "example.com",
    serpDepth: 20,
    languageCode: "tr",
    locationCode: 2792,
    ...overrides,
  });
}

async function storedKeywords(harness: FreeCheckTestDb) {
  const rows = await harness.db.select().from(rankTrackingKeywords);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts the fresh array map() returned
  return rows.map((row) => row.keyword).sort();
}

describe("RankTrackingService keywords", () => {
  let harness: FreeCheckTestDb;

  beforeEach(async () => {
    harness = await createFreeCheckTestDb();
    testDb.current = harness.db;
    keywordOverview.mockReset();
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
    harness.raw.close();
    testDb.current = null;
  });

  it("lowercases with the tracker's language, so Turkish I and İ keep their letters", async () => {
    await seedConfig(harness);

    await RankTrackingService.addKeywords(CONFIG_ID, PROJECT_ID, [
      "İstanbul avukat",
      "KIRMIZI",
    ]);

    expect(await storedKeywords(harness)).toEqual([
      "istanbul avukat",
      "kırmızı",
    ]);
  });

  it("does not re-add a keyword stored by the older lowercasing", async () => {
    await seedConfig(harness);
    await harness.db.insert(rankTrackingKeywords).values({
      id: "kw-legacy",
      configId: CONFIG_ID,
      // What toLowerCase() made of it: "i" plus a combining dot above.
      keyword: "İstanbul avukat".toLowerCase(),
    });

    const result = await RankTrackingService.addKeywords(
      CONFIG_ID,
      PROJECT_ID,
      ["İstanbul avukat"],
    );

    expect(result.added).toBe(0);
  });

  it("keeps a match-case keyword as typed, next to its lowercase twin", async () => {
    await seedConfig(harness, { languageCode: "en", locationCode: 2840 });
    await RankTrackingService.addKeywords(CONFIG_ID, PROJECT_ID, ["Nodex"]);

    const result = await RankTrackingService.addKeywords(
      CONFIG_ID,
      PROJECT_ID,
      ["Nodex"],
      true,
    );

    expect(result.added).toBe(1);
    expect(await storedKeywords(harness)).toEqual(["Nodex", "nodex"]);
  });

  it("matches metrics back to a cased keyword and its lowercase twin", async () => {
    await seedConfig(harness, { languageCode: "en", locationCode: 2840 });
    await harness.db.insert(rankTrackingKeywords).values([
      { id: "kw-cased", configId: CONFIG_ID, keyword: "Nodex" },
      { id: "kw-lower", configId: CONFIG_ID, keyword: "nodex" },
    ]);
    // DataForSEO echoes keywords back lowercased.
    keywordOverview.mockResolvedValue([
      {
        keyword: "nodex",
        keyword_info: { search_volume: 90, cpc: 0.5 },
        keyword_properties: { keyword_difficulty: 12 },
      },
    ]);

    const result = await RankTrackingService.refreshKeywordMetrics(
      CONFIG_ID,
      PROJECT_ID,
      {
        userId: "user1",
        userEmail: "user@example.com",
        organizationId: "org1",
        projectId: PROJECT_ID,
      },
    );

    expect(result).toEqual({ updated: 2 });
    expect(keywordOverview).toHaveBeenCalledWith(
      expect.objectContaining({ keywords: ["nodex"] }),
    );
    const rows = await harness.db.select().from(rankTrackingKeywords);
    expect(rows.map((row) => row.searchVolume)).toEqual([90, 90]);
  });

  describe("triggerAutoCheck", () => {
    const billingCustomer = {
      userId: "user1",
      userEmail: "user@example.com",
      organizationId: "org1",
      projectId: PROJECT_ID,
    };

    it("leaves new keywords to an armed scheduled check due within the hour", async () => {
      await seedConfig(harness, {
        scheduledEnabled: true,
        nextCheckAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      });
      await harness.db
        .insert(rankTrackingKeywords)
        .values({ id: "kw-1", configId: CONFIG_ID, keyword: "seo" });

      await expect(
        RankTrackingService.triggerAutoCheck({
          configId: CONFIG_ID,
          projectId: PROJECT_ID,
          billingCustomer,
        }),
      ).resolves.toEqual({ ok: false, reason: "scheduled_soon" });
    });

    it("starts nothing for a domain without keywords", async () => {
      await seedConfig(harness);

      await expect(
        RankTrackingService.triggerAutoCheck({
          configId: CONFIG_ID,
          projectId: PROJECT_ID,
          billingCustomer,
        }),
      ).resolves.toEqual({ ok: false, reason: "no_keywords" });
    });
  });
});
