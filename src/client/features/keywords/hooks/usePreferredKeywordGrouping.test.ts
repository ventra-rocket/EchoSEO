import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPreferredGrouping } from "./usePreferredKeywordGrouping";

afterEach(() => vi.unstubAllGlobals());

describe("loadPreferredGrouping", () => {
  it("loads a saved boolean for the requested project", () => {
    const getItem = vi.fn((key: string) =>
      key === "keyword-preferred-grouping:project-a" ? "true" : null,
    );
    vi.stubGlobal("localStorage", { getItem });

    expect(loadPreferredGrouping("project-a")).toBe(true);
    expect(getItem).toHaveBeenCalledWith(
      "keyword-preferred-grouping:project-a",
    );
  });

  it("defaults safely when stored preference data is missing or invalid", () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => '"true"'),
    });

    expect(loadPreferredGrouping("project-a")).toBe(false);
  });
});
