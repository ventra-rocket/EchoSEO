import { describe, expect, it } from "vitest";
import { locationCodeSchema } from "@/server/mcp/schemas";

describe("locationCodeSchema", () => {
  it("accepts supported country codes", () => {
    for (const code of [2840, 2826, 2704, 2352]) {
      expect(locationCodeSchema.safeParse(code).success).toBe(true);
    }
  });

  // DataForSEO only rejects these after the request is sent; an agent's guess
  // (840 for 2840, a city code) must fail at input validation instead.
  it("rejects codes outside the country list before any provider call", () => {
    for (const code of [840, 1023191, 0, -2840]) {
      const result = locationCodeSchema.safeParse(code);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain(
        "Unsupported location code",
      );
    }
  });
});
