import { describe, expect, it } from "vitest";
import { createConfigSchema, updateConfigSchema } from "./rank-tracking";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CONFIG_ID = "22222222-2222-4222-8222-222222222222";

// A location DataForSEO cannot serve makes every task of every check fail as a
// charged "Invalid Field: 'location_code'." — refuse it when the tracker is
// saved, not on each check.
describe("rank tracker location validation", () => {
  it("accepts a country from the list and refuses a code outside it", () => {
    const base = {
      projectId: PROJECT_ID,
      domain: "example.com",
      serpDepth: 20,
    };

    expect(
      createConfigSchema.safeParse({ ...base, locationCode: 2840 }).success,
    ).toBe(true);
    // Curitiba's city code: not a country tracker the app offers.
    expect(
      createConfigSchema.safeParse({ ...base, locationCode: 1001634 }).success,
    ).toBe(false);
    expect(
      updateConfigSchema.safeParse({
        projectId: PROJECT_ID,
        configId: CONFIG_ID,
        locationCode: 1001634,
      }).success,
    ).toBe(false);
  });
});
