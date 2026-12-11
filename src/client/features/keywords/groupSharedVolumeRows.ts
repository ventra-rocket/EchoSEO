import type { KeywordResearchRow } from "@/types/keywords";

export type KeywordResearchDisplayRow = KeywordResearchRow & {
  variants: KeywordResearchRow[];
};

const MIN_SHARED_VOLUME = 1000;

function sharedVolumeKey(row: KeywordResearchRow): string | null {
  if (row.searchVolume == null || row.searchVolume < MIN_SHARED_VOLUME) {
    return null;
  }
  const firstVolume = row.trend[0]?.searchVolume;
  if (
    firstVolume === undefined ||
    row.trend.every((entry) => entry.searchVolume === firstVolume)
  ) {
    return null;
  }
  const trend = row.trend
    .map(({ year, month, searchVolume }) => `${year}-${month}:${searchVolume}`)
    .join(",");
  return `${row.searchVolume}|${row.cpc}|${trend}`;
}

/** Fold Google Ads close variants that share a non-bucketed volume signature. */
export function groupSharedVolumeRows(
  rows: KeywordResearchRow[],
  searchedKeyword: string,
): KeywordResearchDisplayRow[] {
  const seed = searchedKeyword.trim().toLowerCase();
  const groups = new Map<string, KeywordResearchDisplayRow>();
  const result: KeywordResearchDisplayRow[] = [];

  for (const row of rows) {
    const key = sharedVolumeKey(row);
    const group = key ? groups.get(key) : undefined;
    if (!group) {
      const displayRow = { ...row, variants: [] };
      if (key) groups.set(key, displayRow);
      result.push(displayRow);
      continue;
    }
    if (row.keyword === seed) {
      const { variants, ...previousLeader } = group;
      Object.assign(group, row, { variants: [previousLeader, ...variants] });
    } else {
      group.variants.push(row);
    }
  }
  return result;
}

export function asDisplayRows(
  rows: KeywordResearchRow[],
): KeywordResearchDisplayRow[] {
  return rows.map((row) => ({ ...row, variants: [] }));
}

export function ungroupRows(
  rows: KeywordResearchDisplayRow[],
): KeywordResearchRow[] {
  return rows.flatMap(({ variants, ...row }) => [row, ...variants]);
}

/**
 * Apply a table's selection for the rows it shows to the full selection:
 * keywords on other pages (and from select-all) stay selected; the shown rows'
 * keywords, leaders and variants alike, follow the table.
 */
export function mergePageSelection(
  selected: ReadonlySet<string>,
  pageRows: KeywordResearchDisplayRow[],
  selectedLeaders: ReadonlySet<string>,
): Set<string> {
  const next = new Set(selected);
  for (const row of pageRows) {
    const keywords = [
      row.keyword,
      ...row.variants.map((variant) => variant.keyword),
    ];
    const isSelected = selectedLeaders.has(row.keyword);
    for (const keyword of keywords) {
      if (isSelected) next.add(keyword);
      else next.delete(keyword);
    }
  }
  return next;
}
