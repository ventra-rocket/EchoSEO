import { SlidersHorizontal, X } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Spinner } from "@/client/ui/spinner";
import type { TagColorKey } from "@/shared/tag-colors";
import type { SavedKeywordTagSummary } from "@/types/keywords";
import { SavedKeywordsFilterPanel } from "./SavedKeywordsFilterPanel";
import { SavedKeywordsTagFilter } from "./SavedKeywordsTagFilter";
import { TagChip } from "./TagChip";
import type { SavedKeywordsFilterForm } from "./useSavedKeywordsFilters";

export function SavedKeywordsFilters({
  filtersForm,
  activeFilterCount,
  showFilters,
  totalCount,
  isFetching,
  onToggleFilters,
  onResetAllFilters,
  availableTags,
  selectedTagIds,
  busyTagIds,
  onToggleTagFilter,
  onClearTagSelection,
  onUpdateTag,
  onDeleteTag,
}: {
  filtersForm: SavedKeywordsFilterForm;
  activeFilterCount: number;
  showFilters: boolean;
  /** Keywords that match the filters; unknown until the first answer. */
  totalCount: number | null;
  isFetching: boolean;
  onToggleFilters: () => void;
  onResetAllFilters: () => void;
  availableTags: SavedKeywordTagSummary[];
  selectedTagIds: string[];
  busyTagIds: Set<string>;
  onToggleTagFilter: (tagId: string) => void;
  onClearTagSelection: () => void;
  onUpdateTag: (input: {
    tagId: string;
    name?: string;
    color?: TagColorKey | null;
  }) => void;
  onDeleteTag: (tagId: string) => void;
}) {
  const intl = useIntl();
  const selectedTags = availableTags.filter((tag) =>
    selectedTagIds.includes(tag.id),
  );
  return (
    <>
      <div className="relative flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
        <Button
          variant="secondary"
          size="sm"
          icon={<SlidersHorizontal />}
          aria-expanded={showFilters}
          aria-controls="saved-keywords-filters"
          className={showFilters ? "bg-muted" : undefined}
          onClick={onToggleFilters}
          iconRight={
            activeFilterCount > 0 ? (
              <Badge size="sm" tone="accent">
                {intl.formatNumber(activeFilterCount)}
              </Badge>
            ) : null
          }
        >
          <FormattedMessage id="saved.table.filter.filtersLabel" />
        </Button>
        <SavedKeywordsTagFilter
          availableTags={availableTags}
          selectedTagIds={selectedTagIds}
          busyTagIds={busyTagIds}
          onToggleTagFilter={onToggleTagFilter}
          onClearSelection={onClearTagSelection}
          onUpdateTag={onUpdateTag}
          onDeleteTag={onDeleteTag}
        />
        <span className="ml-auto flex items-center gap-2 text-[13px] text-muted-foreground tabular-nums">
          {isFetching ? <Spinner className="size-3.5" /> : null}
          {totalCount === null
            ? null
            : intl.formatMessage(
                { id: "saved.table.status.count" },
                { count: totalCount },
              )}
        </span>
      </div>

      {showFilters ? (
        <SavedKeywordsFilterPanel
          form={filtersForm}
          activeFilterCount={activeFilterCount}
          onReset={onResetAllFilters}
        />
      ) : null}

      {selectedTags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-2.5">
          {selectedTags.map((tag) => (
            <TagChip
              key={tag.id}
              tag={tag}
              onClick={() => onToggleTagFilter(tag.id)}
              trailing={<X aria-hidden className="size-3 opacity-70" />}
              title={intl.formatMessage({
                id: "saved.table.tagFilter.removeFilterTitle",
              })}
            />
          ))}
          <Button variant="quiet" size="sm" onClick={onClearTagSelection}>
            <FormattedMessage id="saved.table.tagFilter.clearAllTags" />
          </Button>
        </div>
      ) : null}
    </>
  );
}
