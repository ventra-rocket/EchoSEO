import { Check } from "lucide-react";
import { useIntl } from "react-intl";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { resolveTagColor, tagDotClass } from "@/shared/tag-colors";
import type { SavedKeywordTagSummary } from "@/types/keywords";

/** One tag in a list to tick, with how many keywords carry it. */
export function TagOption({
  tag,
  checked,
  onToggle,
}: {
  tag: SavedKeywordTagSummary;
  checked: boolean;
  onToggle: () => void;
}) {
  const intl = useIntl();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={cn(
        "flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-muted pointer-coarse:min-h-11",
        focusRing,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-[5px] border transition-colors",
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-foreground/25",
        )}
      >
        {checked ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          tagDotClass(resolveTagColor(tag)),
        )}
      />
      <span className="min-w-0 flex-1 truncate text-[13.5px]">{tag.name}</span>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {intl.formatNumber(tag.keywordCount)}
      </span>
    </button>
  );
}
