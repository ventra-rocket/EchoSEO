import type { ReactNode } from "react";
import { cn, focusRing } from "@/client/ui/lib/utils";
import {
  resolveTagColor,
  tagChipClass,
  tagDotClass,
} from "@/shared/tag-colors";
import type { SavedKeywordTag } from "@/types/keywords";

const SIZE_CLASS = {
  xs: "h-5 px-1.5 text-[11.5px]",
  sm: "h-7 px-2.5 text-[12.5px]",
};

export function TagChip({
  tag,
  size = "sm",
  trailing,
  onClick,
  selected,
  title,
}: {
  tag: Pick<SavedKeywordTag, "id" | "name" | "color">;
  size?: keyof typeof SIZE_CLASS;
  trailing?: ReactNode;
  onClick?: () => void;
  /** Leave unset for a chip that is not a choice. */
  selected?: boolean;
  title?: string;
}) {
  const color = resolveTagColor(tag);
  const className = cn(
    "inline-flex max-w-full items-center gap-1.5 rounded-md font-medium",
    SIZE_CLASS[size],
    tagChipClass(color),
    // The tint is enough; the ring marks a chosen chip.
    selected ? "ring-2" : "ring-0",
  );
  const content = (
    <>
      <span
        aria-hidden
        className={cn("size-1.5 shrink-0 rounded-full", tagDotClass(color))}
      />
      <span className="truncate">{tag.name}</span>
      {trailing}
    </>
  );

  if (!onClick) {
    return (
      <span title={title} className={className}>
        {content}
      </span>
    );
  }
  return (
    <button
      type="button"
      title={title}
      aria-pressed={selected}
      className={cn(
        className,
        "cursor-pointer transition-[filter] hover:brightness-95 dark:hover:brightness-125",
        focusRing,
      )}
      onClick={onClick}
    >
      {content}
    </button>
  );
}
