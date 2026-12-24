import { describe, expect, it } from "vitest";
import { isSuspiciousSerp } from "./suspectSerp";

const usual = ["a.vn", "b.vn", "c.vn", "d.vn", "e.vn", "f.vn"];
const other = ["u.com", "v.com", "w.com", "x.com", "y.com", "z.com"];

describe("isSuspiciousSerp", () => {
  it("flags a page that shares fewer than half its sites with the last one", () => {
    expect(isSuspiciousSerp(other, [usual])).toBe(true);
    expect(
      isSuspiciousSerp(
        ["a.vn", "b.vn", "w.com", "x.com", "y.com", "z.com"],
        [usual],
      ),
    ).toBe(true);
  });

  it("accepts a page that keeps half of the smaller list", () => {
    expect(
      isSuspiciousSerp(
        ["a.vn", "b.vn", "c.vn", "x.com", "y.com", "z.com"],
        [usual],
      ),
    ).toBe(false);
    // Three of the smaller list's five sites, out of ten earlier ones.
    expect(
      isSuspiciousSerp(
        ["a.vn", "b.vn", "c.vn", "x.com", "y.com"],
        [[...usual, "g.vn", "h.vn", "i.vn", "j.vn"]],
      ),
    ).toBe(false);
  });

  it("cannot tell from a first check or from a short list on either side", () => {
    expect(isSuspiciousSerp(other, [])).toBe(false);
    expect(isSuspiciousSerp(other.slice(0, 4), [usual])).toBe(false);
    expect(isSuspiciousSerp(other, [usual.slice(0, 4)])).toBe(false);
  });

  it("accepts a lasting change once it matches the earlier suspect page", () => {
    expect(isSuspiciousSerp(other, [usual, other])).toBe(false);
  });
});
