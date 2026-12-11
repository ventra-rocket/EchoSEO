/* eslint-disable max-lines */
/**
 * Trackers per country and language, adding a location with copied keywords,
 * and project-wide pins — against a real SQLite database, so the unique index
 * and the project scoping are the real ones.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sort } from "remeda";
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
const OTHER_PROJECT_ID = "33333333-3333-4333-8333-333333333333";
const SOURCE_ID = "22222222-2222-4222-8222-222222222222";
const FOREIGN_ID = "44444444-4444-4444-8444-444444444444";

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
    { id: PROJECT_ID, organizationId: "org1", name: "Project" },
    { id: OTHER_PROJECT_ID, organizationId: "org1", name: "Other" },
  ]);
});

afterEach(() => {
  harness.raw.close();
  testDb.current = null;
});

async function seedConfig(input: {
  id: string;
  projectId?: string;
  languageCode?: string;
  isActive?: boolean;
}) {
  await harness.db.insert(rankTrackingConfigs).values({
    id: input.id,
    projectId: input.projectId ?? PROJECT_ID,
    domain: "example.com",
    locationCode: 2840,
    languageCode: input.languageCode ?? "en",
    serpDepth: 40,
    isActive: input.isActive ?? true,
  });
}

async function seedKeywords(
  configId: string,
  rows: Array<{ keyword: string; pinnedAt?: string; searchVolume?: number }>,
) {
  await harness.db.insert(rankTrackingKeywords).values(
    rows.map((row, index) => ({
      id: `${configId.slice(0, 8)}-kw-${index}`,
      configId,
      ...row,
    })),
  );
}

function addTracker(
  overrides: {
    languageCode?: string;
    locationCode?: number;
    copyKeywordsFromConfigId?: string;
  } = {},
) {
  return RankTrackingService.createConfig({
    projectId: PROJECT_ID,
    domain: "example.com",
    locationCode: overrides.locationCode ?? 2840,
    languageCode: overrides.languageCode ?? "en",
    serpDepth: 40,
    scheduleInterval: "manual",
    copyKeywordsFromConfigId: overrides.copyKeywordsFromConfigId,
  });
}

async function keywordsOf(configId: string) {
  const rows = await harness.db.select().from(rankTrackingKeywords);
  return sort(
    rows.filter((row) => row.configId === configId),
    (a, b) => a.keyword.localeCompare(b.keyword),
  );
}

describe("one tracker per domain, country and language", () => {
  it("tracks the same domain and country in another language separately", async () => {
    await seedConfig({ id: SOURCE_ID, languageCode: "en" });

    const { configId } = await addTracker({ languageCode: "es" });

    expect(configId).not.toBe(SOURCE_ID);
    const rows = await harness.db.select().from(rankTrackingConfigs);
    expect(
      sort(
        rows.map((row) => row.languageCode),
        (a, b) => a.localeCompare(b),
      ),
    ).toEqual(["en", "es"]);
  });

  it("still refuses a second tracker in the same language", async () => {
    await seedConfig({ id: SOURCE_ID, languageCode: "en" });

    await expect(addTracker({ languageCode: "en" })).rejects.toMatchObject({
      code: "RANK_TRACKER_EXISTS",
    });
  });

  it("re-adding in another language leaves the archived tracker archived", async () => {
    await seedConfig({ id: SOURCE_ID, languageCode: "en", isActive: false });

    const { configId } = await addTracker({ languageCode: "es" });

    expect(configId).not.toBe(SOURCE_ID);
    const archived = (await harness.db.select().from(rankTrackingConfigs)).find(
      (row) => row.id === SOURCE_ID,
    );
    expect(archived?.isActive).toBe(false);
  });

  it("refuses to move an existing tracker to another country or language", async () => {
    await seedConfig({ id: SOURCE_ID });

    await expect(
      RankTrackingService.updateConfig(SOURCE_ID, PROJECT_ID, {
        languageCode: "es",
      }),
    ).rejects.toMatchObject({ code: "RANK_TRACKER_MARKET_LOCKED" });
    await expect(
      RankTrackingService.updateConfig(SOURCE_ID, PROJECT_ID, {
        locationCode: 2826,
      }),
    ).rejects.toMatchObject({ code: "RANK_TRACKER_MARKET_LOCKED" });
    // Resending the current market with another edit is fine.
    await RankTrackingService.updateConfig(SOURCE_ID, PROJECT_ID, {
      locationCode: 2840,
      languageCode: "en",
      serpDepth: 20,
    });
    const [row] = await harness.db.select().from(rankTrackingConfigs);
    expect(row.serpDepth).toBe(20);
  });

  it("refuses renaming a domain onto a market that is already tracked", async () => {
    await seedConfig({ id: SOURCE_ID });
    await harness.db.insert(rankTrackingConfigs).values({
      id: FOREIGN_ID,
      projectId: PROJECT_ID,
      domain: "other.com",
      serpDepth: 40,
    });

    await expect(
      RankTrackingService.updateConfig(FOREIGN_ID, PROJECT_ID, {
        domain: "example.com",
      }),
    ).rejects.toMatchObject({ code: "RANK_TRACKER_EXISTS" });
  });
});

describe("adding a location with copied keywords", () => {
  it("copies keywords and pins, lowercased for the new language, without metrics", async () => {
    await seedConfig({ id: SOURCE_ID });
    await seedKeywords(SOURCE_ID, [
      { keyword: "seo tools", pinnedAt: "2026-01-01T00:00:00.000Z" },
      // Stored with capitals: tracked with match case.
      { keyword: "Nodex", searchVolume: 900 },
      { keyword: "iphone" },
    ]);

    const result = await addTracker({
      languageCode: "tr",
      copyKeywordsFromConfigId: SOURCE_ID,
    });

    expect(result.copiedKeywords).toBe(3);
    const copied = await keywordsOf(result.configId);
    expect(copied.map((row) => row.keyword)).toEqual([
      "iphone",
      "Nodex",
      "seo tools",
    ]);
    expect(copied.find((row) => row.keyword === "seo tools")?.pinnedAt).toBe(
      "2026-01-01T00:00:00.000Z",
    );
    expect(copied.find((row) => row.keyword === "Nodex")?.searchVolume).toBe(
      null,
    );
  });

  it("refuses a source tracker from another project and creates nothing", async () => {
    await seedConfig({ id: FOREIGN_ID, projectId: OTHER_PROJECT_ID });
    await seedKeywords(FOREIGN_ID, [{ keyword: "secret" }]);

    await expect(
      addTracker({ languageCode: "es", copyKeywordsFromConfigId: FOREIGN_ID }),
    ).rejects.toThrow(/not found/);
    const rows = await harness.db.select().from(rankTrackingConfigs);
    expect(rows.map((row) => row.id)).toEqual([FOREIGN_ID]);
  });

  it("does not duplicate keywords an archived target already has", async () => {
    const archivedId = "55555555-5555-4555-8555-555555555555";
    await seedConfig({ id: SOURCE_ID });
    await seedConfig({ id: archivedId, languageCode: "es", isActive: false });
    await seedKeywords(SOURCE_ID, [{ keyword: "seo" }, { keyword: "rank" }]);
    await seedKeywords(archivedId, [{ keyword: "seo" }]);

    const result = await addTracker({
      languageCode: "es",
      copyKeywordsFromConfigId: SOURCE_ID,
    });

    expect(result).toMatchObject({ configId: archivedId, copiedKeywords: 1 });
    expect((await keywordsOf(archivedId)).map((row) => row.keyword)).toEqual([
      "rank",
      "seo",
    ]);
  });
});

describe("pinning keywords", () => {
  it("pins and unpins keywords of the tracker for the whole project", async () => {
    await seedConfig({ id: SOURCE_ID });
    await seedKeywords(SOURCE_ID, [{ keyword: "seo" }, { keyword: "rank" }]);
    const [first] = await keywordsOf(SOURCE_ID);

    const pinned = await RankTrackingService.setKeywordsPinned(
      SOURCE_ID,
      PROJECT_ID,
      [first.id, first.id],
      true,
    );
    expect(pinned).toEqual({ updated: 1, updatedIds: [first.id] });
    expect((await keywordsOf(SOURCE_ID))[0].pinnedAt).not.toBeNull();

    await RankTrackingService.setKeywordsPinned(
      SOURCE_ID,
      PROJECT_ID,
      [first.id],
      false,
    );
    expect((await keywordsOf(SOURCE_ID))[0].pinnedAt).toBeNull();
  });

  it("refuses a tracker from another project", async () => {
    await seedConfig({ id: FOREIGN_ID, projectId: OTHER_PROJECT_ID });
    await seedKeywords(FOREIGN_ID, [{ keyword: "secret" }]);
    const [foreign] = await keywordsOf(FOREIGN_ID);

    await expect(
      RankTrackingService.setKeywordsPinned(
        FOREIGN_ID,
        PROJECT_ID,
        [foreign.id],
        true,
      ),
    ).rejects.toThrow(/not found/);
    expect((await keywordsOf(FOREIGN_ID))[0].pinnedAt).toBeNull();
  });

  it("ignores keyword ids that belong to another tracker", async () => {
    await seedConfig({ id: SOURCE_ID });
    await seedConfig({ id: FOREIGN_ID, projectId: OTHER_PROJECT_ID });
    await seedKeywords(FOREIGN_ID, [{ keyword: "secret" }]);
    const [foreign] = await keywordsOf(FOREIGN_ID);

    const result = await RankTrackingService.setKeywordsPinned(
      SOURCE_ID,
      PROJECT_ID,
      [foreign.id],
      true,
    );

    expect(result.updated).toBe(0);
    expect((await keywordsOf(FOREIGN_ID))[0].pinnedAt).toBeNull();
  });
});
