import { Check, Plus, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Input } from "@/client/ui/input";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { Tabs, TabsList, TabsTrigger } from "@/client/ui/tabs";
import type { SavedKeywordTag, SavedKeywordTagSummary } from "@/types/keywords";
import { TagChip } from "./TagChip";
import { TagOption } from "./TagOption";

type Mode = "add" | "remove";

export function SavedKeywordsBulkTagsDialog({
  availableTags,
  selectedCount,
  selectedRowTags,
  isPending,
  onClose,
  onApply,
}: {
  availableTags: SavedKeywordTagSummary[];
  selectedCount: number;
  /** Tags currently attached to the selected rows (deduped). Used to show
   *  initial state and to compute which existing tags can be removed. */
  selectedRowTags: SavedKeywordTag[];
  isPending: boolean;
  onClose: () => void;
  onApply: (input: { addTags?: string[]; removeTagIds?: string[] }) => void;
}) {
  const intl = useIntl();
  const [mode, setMode] = useState<Mode>("add");
  const [query, setQuery] = useState("");
  const [addNames, setAddNames] = useState<string[]>([]);
  const [removeIds, setRemoveIds] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalizedAddSet = useMemo(
    () => new Set(addNames.map((name) => name.toLocaleLowerCase())),
    [addNames],
  );

  const availableByNormalized = useMemo(() => {
    const map = new Map<string, SavedKeywordTagSummary>();
    for (const tag of availableTags) {
      map.set(tag.normalizedName, tag);
    }
    return map;
  }, [availableTags]);

  const filteredAvailable = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return availableTags;
    return availableTags.filter((tag) => tag.normalizedName.includes(q));
  }, [availableTags, query]);

  const trimmedQuery = query.trim();
  const queryNormalized = trimmedQuery.toLocaleLowerCase();
  const showCreate =
    mode === "add" &&
    trimmedQuery.length > 0 &&
    !availableByNormalized.has(queryNormalized) &&
    !normalizedAddSet.has(queryNormalized);

  const canApply = !isPending && (addNames.length > 0 || removeIds.length > 0);

  const handleToggleAdd = (tag: SavedKeywordTagSummary) => {
    setAddNames((current) =>
      normalizedAddSet.has(tag.normalizedName)
        ? current.filter(
            (name) => name.toLocaleLowerCase() !== tag.normalizedName,
          )
        : [...current, tag.name],
    );
    setRemoveIds((current) => current.filter((id) => id !== tag.id));
  };

  const handleCreate = () => {
    if (!trimmedQuery) return;
    setAddNames((current) =>
      current.some((name) => name.toLocaleLowerCase() === queryNormalized)
        ? current
        : [...current, trimmedQuery],
    );
    setQuery("");
    inputRef.current?.focus();
  };

  const handleToggleRemove = (tag: SavedKeywordTag) => {
    setRemoveIds((current) =>
      current.includes(tag.id)
        ? current.filter((id) => id !== tag.id)
        : [...current, tag.id],
    );
    setAddNames((current) =>
      current.filter((name) => name.toLocaleLowerCase() !== tag.normalizedName),
    );
  };

  return (
    <Dialog
      sheet
      open
      onOpenChange={onClose}
      title={<FormattedMessage id="saved.bulkTagsModal.title" />}
      description={
        <FormattedMessage
          id="saved.bulkTagsModal.subtitle"
          values={{ count: selectedCount }}
        />
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            <FormattedMessage id="common.action.cancel" />
          </Button>
          <Button
            disabled={!canApply}
            loading={isPending}
            onClick={() =>
              onApply({
                addTags: addNames.length > 0 ? addNames : undefined,
                removeTagIds: removeIds.length > 0 ? removeIds : undefined,
              })
            }
          >
            <FormattedMessage id="saved.bulkTagsModal.apply" />
          </Button>
        </>
      }
    >
      <div className="space-y-3 pb-2">
        <Tabs
          variant="pill"
          fullWidth
          value={mode}
          onValueChange={(next) =>
            setMode(next === "remove" ? "remove" : "add")
          }
        >
          <TabsList
            aria-label={intl.formatMessage({ id: "saved.bulkTagsModal.title" })}
          >
            <TabsTrigger value="add" badge={addNames.length || undefined}>
              {intl.formatMessage({ id: "saved.bulkTagsModal.addTagsTab" })}
            </TabsTrigger>
            <TabsTrigger value="remove" badge={removeIds.length || undefined}>
              {intl.formatMessage({ id: "saved.bulkTagsModal.removeTagsTab" })}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {mode === "add" ? (
          <>
            <Input
              ref={inputRef}
              data-autofocus
              size="lg"
              icon={<Search />}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && showCreate) {
                  event.preventDefault();
                  handleCreate();
                }
              }}
              aria-label={intl.formatMessage({
                id: "saved.bulkTagsModal.searchPlaceholder",
              })}
              placeholder={intl.formatMessage({
                id: "saved.bulkTagsModal.searchPlaceholder",
              })}
            />
            {addNames.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {addNames.map((name) => {
                  const normalizedName = name.toLocaleLowerCase();
                  return (
                    <TagChip
                      key={name}
                      tag={
                        availableByNormalized.get(normalizedName) ?? {
                          id: `new:${name}`,
                          name,
                          color: null,
                        }
                      }
                      onClick={() =>
                        setAddNames((current) =>
                          current.filter(
                            (existingName) => existingName !== name,
                          ),
                        )
                      }
                      trailing={<X aria-hidden className="size-3 opacity-70" />}
                      title={intl.formatMessage({
                        id: "saved.bulkTagsModal.removeFromSelectionTitle",
                      })}
                    />
                  );
                })}
              </div>
            ) : null}

            <div className="-mx-2.5 max-h-60 overflow-y-auto px-0.5 py-0.5">
              {showCreate ? (
                <button
                  type="button"
                  onClick={handleCreate}
                  className={cn(
                    "flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px] hover:bg-muted",
                    focusRing,
                  )}
                >
                  <Plus aria-hidden className="size-4 text-primary" />
                  <span className="min-w-0 truncate">
                    <FormattedMessage
                      id="saved.bulkTagsModal.createQuery"
                      values={{ query: trimmedQuery }}
                    />
                  </span>
                </button>
              ) : null}
              {filteredAvailable.length === 0 && !showCreate ? (
                <p className="px-3 py-6 text-center text-[13px] text-balance text-muted-foreground">
                  <FormattedMessage
                    id={
                      availableTags.length === 0
                        ? "saved.bulkTagsModal.emptyNoTags"
                        : "saved.bulkTagsModal.emptyNoMatches"
                    }
                  />
                </p>
              ) : null}
              {filteredAvailable.map((tag) => (
                <div key={tag.id} className="flex">
                  <TagOption
                    tag={tag}
                    checked={normalizedAddSet.has(tag.normalizedName)}
                    onToggle={() => handleToggleAdd(tag)}
                  />
                </div>
              ))}
            </div>
          </>
        ) : selectedRowTags.length === 0 ? (
          <p className="px-3 py-6 text-center text-[13px] text-balance text-muted-foreground">
            <FormattedMessage id="saved.bulkTagsModal.removeEmpty" />
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 py-1">
              {selectedRowTags.map((tag) => {
                const checked = removeIds.includes(tag.id);
                return (
                  <TagChip
                    key={tag.id}
                    tag={tag}
                    onClick={() => handleToggleRemove(tag)}
                    selected={checked}
                    trailing={
                      checked ? <Check aria-hidden className="size-3" /> : null
                    }
                    title={intl.formatMessage({
                      id: checked
                        ? "saved.bulkTagsModal.willBeRemovedTitle"
                        : "saved.bulkTagsModal.clickToRemoveTitle",
                    })}
                  />
                );
              })}
            </div>
            <p role="status" className="text-[13px] text-muted-foreground">
              {removeIds.length > 0 ? (
                <FormattedMessage
                  id="saved.bulkTagsModal.removeSummary"
                  values={{ count: removeIds.length }}
                />
              ) : (
                <FormattedMessage id="saved.bulkTagsModal.removeHint" />
              )}
            </p>
          </>
        )}
      </div>
    </Dialog>
  );
}
