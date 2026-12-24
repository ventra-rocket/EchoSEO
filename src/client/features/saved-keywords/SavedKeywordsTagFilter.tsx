import {
  ChevronDown,
  MoreHorizontal,
  Search,
  Tag as TagIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { Button } from "@/client/ui/button";
import { Input } from "@/client/ui/input";
import type { TagColorKey } from "@/shared/tag-colors";
import type { SavedKeywordTagSummary } from "@/types/keywords";
import { ManageTagRow } from "./ManageTagRow";
import { TagOption } from "./TagOption";

/** Filters by tag, and renames, recolours or deletes tags in place. */
export function SavedKeywordsTagFilter({
  availableTags,
  selectedTagIds,
  onToggleTagFilter,
  onClearSelection,
  onUpdateTag,
  onDeleteTag,
  busyTagIds,
}: {
  availableTags: SavedKeywordTagSummary[];
  selectedTagIds: string[];
  onToggleTagFilter: (tagId: string) => void;
  onClearSelection: () => void;
  onUpdateTag: (input: {
    tagId: string;
    name?: string;
    color?: TagColorKey | null;
  }) => void;
  onDeleteTag: (tagId: string) => void;
  busyTagIds: Set<string>;
}) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [managingTagId, setManagingTagId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
      setManagingTagId(null);
    };
    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && containerRef.current?.contains(target)) {
        return;
      }
      close();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const filteredTags = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return availableTags;
    return availableTags.filter((tag) => tag.normalizedName.includes(q));
  }, [availableTags, query]);

  return (
    // On phones the panel spans the toolbar instead of the button.
    <div ref={containerRef} className="sm:relative">
      <Button
        variant="secondary"
        size="sm"
        icon={<TagIcon />}
        aria-expanded={open}
        className={open ? "bg-muted" : undefined}
        iconRight={
          <>
            {selectedTagIds.length > 0 ? (
              <Badge size="sm" tone="accent">
                {intl.formatNumber(selectedTagIds.length)}
              </Badge>
            ) : null}
            <ChevronDown />
          </>
        }
        onClick={() => setOpen((current) => !current)}
      >
        {intl.formatMessage({ id: "saved.table.tagFilter.label" })}
      </Button>

      {open ? (
        <div className="absolute top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-border bg-popover shadow-[0_12px_32px_-8px_rgb(0_0_0/0.25)] max-sm:inset-x-3 sm:left-0 sm:w-80">
          <div className="p-2">
            <Input
              autoFocus
              type="search"
              icon={<Search />}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={intl.formatMessage({
                id: "saved.table.tagFilter.searchPlaceholder",
              })}
              placeholder={intl.formatMessage({
                id: "saved.table.tagFilter.searchPlaceholder",
              })}
            />
          </div>
          <div className="max-h-96 overflow-y-auto border-t border-border p-1.5">
            {filteredTags.length === 0 ? (
              <p className="px-3 py-6 text-center text-[13px] text-balance text-muted-foreground">
                {intl.formatMessage({
                  id:
                    availableTags.length === 0
                      ? "saved.table.tagFilter.noTagsYet"
                      : "saved.table.tagFilter.noSearchMatch",
                })}
              </p>
            ) : null}
            {filteredTags.map((tag) => {
              const isManaging = managingTagId === tag.id;
              return (
                <div key={tag.id}>
                  <div className="flex items-center gap-0.5">
                    <TagOption
                      tag={tag}
                      checked={selectedTagIds.includes(tag.id)}
                      onToggle={() => onToggleTagFilter(tag.id)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<MoreHorizontal />}
                      aria-expanded={isManaging}
                      className={isManaging ? "bg-muted" : undefined}
                      onClick={() =>
                        setManagingTagId(isManaging ? null : tag.id)
                      }
                      aria-label={intl.formatMessage(
                        { id: "saved.table.tagFilter.manageAriaLabel" },
                        { name: tag.name },
                      )}
                    />
                  </div>
                  {isManaging ? (
                    <ManageTagRow
                      tag={tag}
                      isBusy={busyTagIds.has(tag.id)}
                      onSave={(input) => {
                        onUpdateTag({ tagId: tag.id, ...input });
                        setManagingTagId(null);
                      }}
                      onDelete={() => {
                        onDeleteTag(tag.id);
                        setManagingTagId(null);
                      }}
                      onCancel={() => setManagingTagId(null)}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
          {selectedTagIds.length > 0 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-2 text-[13px] text-muted-foreground">
              {intl.formatMessage(
                { id: "saved.table.tagFilter.selectedCount" },
                { count: selectedTagIds.length },
              )}
              <Button variant="quiet" size="sm" onClick={onClearSelection}>
                {intl.formatMessage({
                  id: "saved.table.tagFilter.clearAllTags",
                })}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
