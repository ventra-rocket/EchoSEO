import { describe, expect, it } from "vitest";
import {
  computeHasMore,
  observedTotalCount,
} from "@/server/features/domain/services/pagination";

describe("computeHasMore", () => {
  it("uses totalCount against the raw fetched offset when known", () => {
    expect(computeHasMore(0, 100, 250, 100)).toBe(true);
    expect(computeHasMore(200, 50, 250, 100)).toBe(false);
  });

  it("returns false for a full page whose fetched count reaches totalCount", () => {
    expect(computeHasMore(0, 100, 100, 100)).toBe(false);
  });

  it("ends on a short or empty page even when totalCount overshoots", () => {
    expect(computeHasMore(0, 96, 108, 100)).toBe(false);
    expect(computeHasMore(100, 0, 108, 100)).toBe(false);
  });

  it("falls back to a full-page check when totalCount is unknown", () => {
    expect(computeHasMore(0, 100, null, 100)).toBe(true);
    expect(computeHasMore(0, 100, undefined, 100)).toBe(true);
    expect(computeHasMore(100, 40, null, 100)).toBe(false);
  });

  it("keeps paginating when the mapper dropped rows from a full provider page", () => {
    // The regression this exists for: passing the post-filter count (say 97 of
    // 100 fetched rows mapped) reported hasMore=false and stranded every later
    // page. The raw fetched count is what the provider's offset advances by.
    expect(computeHasMore(0, 100, null, 100)).toBe(true);
    expect(computeHasMore(0, 100, 250, 100)).toBe(true);
  });
});

describe("observedTotalCount", () => {
  it.each([
    // [offset, fetched, provider total, page size, expected]
    [0, 96, 108, 100, 96],
    [100, 40, 208, 100, 140],
    [0, 0, 5, 100, 0],
    // The end was not observed, so the provider's figure stands.
    [100, 0, 108, 100, 108],
    [0, 100, 250, 100, 250],
    [0, 40, null, 100, null],
  ])(
    "offset %i, %i rows, total %s, size %i -> %s",
    (offset, fetched, total, size, expected) => {
      expect(observedTotalCount(offset, fetched, total, size)).toBe(expected);
    },
  );
});
