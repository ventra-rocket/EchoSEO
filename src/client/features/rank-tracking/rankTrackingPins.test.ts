import { describe, expect, it } from "vitest";
import {
  createTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import type { RankTrackingRow } from "@/types/schemas/rank-tracking";
import {
  pinnedColumn,
  sortingWithPinnedFirst,
  sortingWithoutPinned,
} from "./rankTrackingPins";
import { visibleRankTablePage } from "./rankTablePaging";

type Row = RankTrackingRow;

const emptyDevice = {
  position: null,
  previousPosition: null,
  rankingUrl: null,
  serpFeatures: [],
  checkedAt: null,
  suspectCheckedAt: null,
};

function makeRow(id: string, keyword: string, pinned: boolean): Row {
  return {
    trackingKeywordId: id,
    keyword,
    pinned,
    matchCase: false,
    searchVolume: null,
    keywordDifficulty: null,
    cpc: null,
    desktop: emptyDevice,
    mobile: emptyDevice,
  };
}

const keywordColumn: ColumnDef<Row> = {
  id: "keyword",
  accessorKey: "keyword",
  sortingFn: "alphanumeric",
};

/** Keywords in the order the rank table draws them on `pageIndex`. */
function drawnKeywords(
  rows: Row[],
  sorting: SortingState,
  pagination = { pageIndex: 0, pageSize: 100 },
) {
  const table = createTable<Row>({
    data: rows,
    columns: [pinnedColumn, keywordColumn],
    state: {
      sorting: sortingWithPinnedFirst(sorting),
      pagination,
      columnPinning: {},
      columnVisibility: {},
    },
    onStateChange: () => {},
    renderFallbackValue: null,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  return table.getRowModel().rows.map((row) => row.original.keyword);
}

const rows: Row[] = [
  makeRow("1", "beta", false),
  makeRow("2", "delta", true),
  makeRow("3", "alpha", false),
  makeRow("4", "charlie", true),
];

describe("pinned keywords in the rank table", () => {
  it("come first and keep the user's sort within each group", () => {
    expect(drawnKeywords(rows, [{ id: "keyword", desc: false }])).toEqual([
      "charlie",
      "delta",
      "alpha",
      "beta",
    ]);
    expect(drawnKeywords(rows, [{ id: "keyword", desc: true }])).toEqual([
      "delta",
      "charlie",
      "beta",
      "alpha",
    ]);
  });

  it("stay first on every page, ahead of the rows that follow", () => {
    expect(
      drawnKeywords(rows, [{ id: "keyword", desc: false }], {
        pageIndex: 1,
        pageSize: 2,
      }),
    ).toEqual(["alpha", "beta"]);
  });

  it("never leak the pinned-first prefix into the sort the user owns", () => {
    const next = sortingWithoutPinned(
      sortingWithPinnedFirst([{ id: "keyword", desc: true }]),
    );
    expect(next).toEqual([{ id: "keyword", desc: true }]);
  });
});

describe("visibleRankTablePage", () => {
  const paging = { page: 3, pageSize: 50, key: "sort:filters" };

  it("keeps the chosen page under the same sort and filters", () => {
    expect(visibleRankTablePage(paging, "sort:filters", 500)).toBe(3);
  });

  it("returns to the first page when the sort or filters change", () => {
    expect(visibleRankTablePage(paging, "sort:other-filters", 500)).toBe(1);
  });

  it("falls back to the last page when rows shrink under it", () => {
    expect(visibleRankTablePage(paging, "sort:filters", 120)).toBe(3);
    expect(visibleRankTablePage(paging, "sort:filters", 60)).toBe(2);
    expect(visibleRankTablePage(paging, "sort:filters", 0)).toBe(1);
  });
});
