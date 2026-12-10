import { describe, expect, it } from "vitest";
import type { KeywordResearchRow } from "@/types/keywords";
import {
  groupSharedVolumeRows,
  mergePageSelection,
  ungroupRows,
} from "./groupSharedVolumeRows";

const trend = [
  { year: 2026, month: 8, searchVolume: 12_000 },
  { year: 2026, month: 9, searchVolume: 11_000 },
];

function row(
  keyword: string,
  overrides: Partial<KeywordResearchRow> = {},
): KeywordResearchRow {
  return {
    keyword,
    searchVolume: 12_000,
    trend,
    cpc: 2.5,
    competition: 0.4,
    keywordDifficulty: 30,
    intent: "informational",
    ...overrides,
  };
}

describe("shared search-volume groups", () => {
  it("groups identical volume, CPC, and changing monthly-series rows", () => {
    const source = [row("caregiving"), row("caregiver")];
    const grouped = groupSharedVolumeRows(source, "caregiving");

    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({
      keyword: "caregiving",
      variants: [source[1]],
    });
    expect(ungroupRows(grouped)).toEqual(source);
  });

  it("promotes a matching searched keyword without losing earlier variants", () => {
    const rows = [row("caregivers"), row("caregiver"), row("caregiving")];
    const [group] = groupSharedVolumeRows(rows, " Caregiving ");

    expect(group.keyword).toBe("caregiving");
    expect(group.variants.map((variant) => variant.keyword)).toEqual([
      "caregivers",
      "caregiver",
    ]);
  });

  it("does not fold low-volume buckets, flat series, or differing CPC values", () => {
    const rows = [
      row("low one", { searchVolume: 90 }),
      row("low two", { searchVolume: 90 }),
      row("flat one", {
        trend: [{ year: 2026, month: 9, searchVolume: 12_000 }],
      }),
      row("flat two", {
        trend: [{ year: 2026, month: 9, searchVolume: 12_000 }],
      }),
      row("cpc one"),
      row("cpc two", { cpc: 2.6 }),
    ];

    expect(groupSharedVolumeRows(rows, "seed")).toHaveLength(rows.length);
  });
});

describe("mergePageSelection", () => {
  it("keeps selections on other pages when a row on this page changes", () => {
    const page2 = [
      { ...row("leader"), variants: [row("variant")] },
      { ...row("other"), variants: [] },
    ];
    const selected = new Set(["page-1-keyword", "other"]);

    const next = mergePageSelection(selected, page2, new Set(["leader"]));

    expect(next).toEqual(new Set(["page-1-keyword", "leader", "variant"]));
  });
});
