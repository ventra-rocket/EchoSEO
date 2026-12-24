import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Star } from "lucide-react";
import { useIntl } from "react-intl";
import { cn, focusRing } from "@/client/ui/lib/utils";
import type { RankTrackingRow } from "@/types/schemas/rank-tracking";

export type SetKeywordPinned = (vars: {
  trackingKeywordId: string;
  pinned: boolean;
}) => void;

// Hidden column. The table always sorts by it first, so pinned keywords stay
// on top and each group keeps the sort the user picked.
export const PINNED_COLUMN_ID = "pinned";

export const pinnedColumn: ColumnDef<RankTrackingRow> = {
  id: PINNED_COLUMN_ID,
  accessorFn: (row) => (row.pinned ? 0 : 1),
  enableSorting: true,
  enableHiding: true,
};

/** The table's sorting: pinned keywords first, then the user's own sort. */
export function sortingWithPinnedFirst(sorting: SortingState): SortingState {
  return [{ id: PINNED_COLUMN_ID, desc: false }, ...sorting];
}

/** The user's own sort, without the pinned-first prefix the table adds. */
export function sortingWithoutPinned(sorting: SortingState): SortingState {
  return sorting.filter((sort) => sort.id !== PINNED_COLUMN_ID);
}

export function PinButton({
  row,
  onSetPinned,
}: {
  row: RankTrackingRow;
  onSetPinned: SetKeywordPinned;
}) {
  const intl = useIntl();
  // Names the keyword so each row's button reads differently to screen readers.
  const label = intl.formatMessage(
    { id: row.pinned ? "rank.table.pin.unpin" : "rank.table.pin.pin" },
    { keyword: row.keyword },
  );
  return (
    <button
      type="button"
      className={cn(
        "-my-1 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-muted",
        focusRing,
        row.pinned
          ? "text-amber-500"
          : "text-muted-foreground/50 hover:text-foreground",
      )}
      onClick={() =>
        onSetPinned({
          trackingKeywordId: row.trackingKeywordId,
          pinned: !row.pinned,
        })
      }
      aria-label={label}
      aria-pressed={row.pinned}
      title={label}
    >
      <Star className={`size-3.5 ${row.pinned ? "fill-current" : ""}`} />
    </button>
  );
}
