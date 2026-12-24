import { describe, expect, it, vi } from "vitest";
import { opensInApp } from "./menu-link";

describe("opensInApp", () => {
  it("takes a plain click from the browser", () => {
    const preventDefault = vi.fn();
    expect(opensInApp({ preventDefault })).toBe(true);
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it.each(["metaKey", "ctrlKey", "shiftKey"] as const)(
    "leaves a click with %s to the browser, which opens a new tab or window",
    (key) => {
      const preventDefault = vi.fn();
      expect(opensInApp({ preventDefault, [key]: true })).toBe(false);
      expect(preventDefault).not.toHaveBeenCalled();
    },
  );
});
