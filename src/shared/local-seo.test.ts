import { describe, expect, it } from "vitest";
import {
  buildLocalGrid,
  estimateLocalRunUsd,
  isLocalGridOnMap,
  kmToUnit,
  localGridSpanKm,
  localGridZoom,
  localPointCoordinate,
  localPointOffsetKm,
  localRankBand,
  maxLocalKeywordsForGrid,
  roundDistance,
  unitToKm,
  MAX_LOCAL_SEARCHES_PER_RUN,
} from "./local-seo";

const PITTSBURGH = { latitude: 40.4406, longitude: -79.9959 };

describe("buildLocalGrid", () => {
  it("puts the center in the middle and orders points north-west first", () => {
    const grid = buildLocalGrid(PITTSBURGH, 3, 1);

    expect(grid).toHaveLength(9);
    expect(grid[4]).toMatchObject({ row: 1, col: 1, ...PITTSBURGH });
    // Row 0 is north of the center, column 0 west of it.
    expect(grid[0].latitude).toBeGreaterThan(PITTSBURGH.latitude);
    expect(grid[0].longitude).toBeLessThan(PITTSBURGH.longitude);
    expect(grid[8].latitude).toBeLessThan(PITTSBURGH.latitude);
    expect(grid[8].longitude).toBeGreaterThan(PITTSBURGH.longitude);
  });

  it("spaces neighbouring points by the requested distance", () => {
    const grid = buildLocalGrid(PITTSBURGH, 5, 2);
    const center = grid[12];

    // One step north, and one step east, of the center.
    const north = localPointOffsetKm(center, grid[7]);
    const east = localPointOffsetKm(center, grid[13]);

    expect(north.north).toBeCloseTo(2, 2);
    expect(north.east).toBeCloseTo(0, 6);
    expect(east.east).toBeCloseTo(2, 2);
    expect(east.north).toBeCloseTo(0, 6);
  });

  it("widens longitude steps away from the equator so steps stay 1 km", () => {
    const tropical = buildLocalGrid({ latitude: 10, longitude: 0 }, 3, 1);
    const arctic = buildLocalGrid({ latitude: 70, longitude: 0 }, 3, 1);

    const tropicalStep = tropical[5].longitude - tropical[4].longitude;
    const arcticStep = arctic[5].longitude - arctic[4].longitude;

    expect(arcticStep).toBeGreaterThan(tropicalStep * 2.5);
    expect(localPointOffsetKm(arctic[4], arctic[5]).east).toBeCloseTo(1, 2);
  });

  it("covers every cell of a 7x7 grid exactly once", () => {
    const grid = buildLocalGrid(PITTSBURGH, 7, 0.5);
    const cells = new Set(grid.map((point) => `${point.row}:${point.col}`));

    expect(grid).toHaveLength(49);
    expect(cells.size).toBe(49);
  });

  it("refuses a grid that would reach past the poles", () => {
    expect(isLocalGridOnMap(PITTSBURGH, 7, 10)).toBe(true);
    expect(isLocalGridOnMap({ latitude: 84.9, longitude: 0 }, 7, 10)).toBe(
      false,
    );
  });
});

describe("distance units", () => {
  it("converts kilometres and miles both ways", () => {
    expect(kmToUnit(1.609344, "mi")).toBeCloseTo(1, 9);
    expect(unitToKm(1, "mi")).toBeCloseTo(1.609344, 9);
    expect(kmToUnit(5, "km")).toBe(5);
  });

  it("rounds finer below ten than above", () => {
    expect(roundDistance(1.23456, "km")).toBe(1.23);
    expect(roundDistance(12.3456, "km")).toBe(12.3);
    expect(roundDistance(3.218688, "mi")).toBe(2);
  });

  it("measures the grid edge to edge, not centre to edge", () => {
    expect(localGridSpanKm(5, 2)).toBe(8);
    expect(localGridSpanKm(3, 1)).toBe(2);
  });
});

describe("search settings", () => {
  it("keeps the viewport wide enough for the spacing", () => {
    // A 2 km spacing needs a viewport spanning at least ~2.5 km.
    const zoom = localGridZoom(2, 40);
    const viewportKm =
      (40075 * Math.cos((40 * Math.PI) / 180) * 1.5) / 2 ** zoom;

    expect(viewportKm).toBeGreaterThan(2.5);
    // Wider spacing must not zoom in.
    expect(localGridZoom(5, 40)).toBeLessThanOrEqual(zoom);
  });

  it("formats a point as the provider's coordinate", () => {
    expect(
      localPointCoordinate({ latitude: 40.44, longitude: -79.99 }, 13),
    ).toBe("40.44,-79.99,13z");
  });
});

describe("run size and cost", () => {
  it("prices one search per point per keyword", () => {
    expect(estimateLocalRunUsd(5, 4)).toEqual({
      points: 25,
      searches: 100,
      costUsd: 0.2,
    });
  });

  it("caps keywords so no grid can exceed the per-run search limit", () => {
    for (const size of [3, 5, 7]) {
      const keywords = maxLocalKeywordsForGrid(size);
      expect(keywords).toBeGreaterThan(0);
      expect(size * size * keywords).toBeLessThanOrEqual(
        MAX_LOCAL_SEARCHES_PER_RUN,
      );
    }
  });
});

describe("localRankBand", () => {
  it("bands by what a searcher sees", () => {
    expect(localRankBand(1)).toBe("top3");
    expect(localRankBand(3)).toBe("top3");
    expect(localRankBand(4)).toBe("top10");
    expect(localRankBand(11)).toBe("top20");
    expect(localRankBand(null)).toBe("none");
  });
});
