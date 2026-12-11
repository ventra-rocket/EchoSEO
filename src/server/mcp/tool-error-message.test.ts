import { expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { toolErrorMessage } from "@/server/mcp/tool-error-message";

// An agent that reads a provider outage as a bad request rewrites a request
// that was fine; it should retry later instead.
it("tells the agent a provider outage is not a problem with the request", () => {
  expect(
    toolErrorMessage(
      new AppError("UPSTREAM_UNAVAILABLE", "DataForSEO HTTP 503"),
    ),
  ).toBe(
    "DataForSEO HTTP 503 The data provider is temporarily unavailable; this is not a problem with the request.",
  );
});

it("passes any other error message through unchanged", () => {
  expect(toolErrorMessage(new AppError("VALIDATION_ERROR", "Bad seed"))).toBe(
    "Bad seed",
  );
  expect(toolErrorMessage("boom")).toBe("boom");
});
