import { TriangleAlert } from "lucide-react";
import { useIntl } from "react-intl";
import { Tooltip } from "@/client/ui/tooltip";
import { parseRankTimestamp } from "./rankTimestamps";

// How a check that got an unusual results page is shown. Google answers part of
// automated searches with the wrong websites, so such a check never counts as a
// position or a change.

/** Beside a position that is older than the keyword's latest check. */
export function LastReliableCheckMarker({
  suspectCheckedAt,
  checkedAt,
}: {
  suspectCheckedAt: string;
  checkedAt: string;
}) {
  const intl = useIntl();
  return (
    <UnreliableIcon
      hint={intl.formatMessage(
        { id: "rank.table.unreliable.showingLast" },
        {
          date: intl.formatDate(parseRankTimestamp(suspectCheckedAt), {
            dateStyle: "medium",
          }),
          lastDate: intl.formatDate(parseRankTimestamp(checkedAt), {
            dateStyle: "medium",
          }),
        },
      )}
    />
  );
}

/** Instead of a position when no check of the keyword could be trusted. */
export function NoReliableData({
  suspectCheckedAt,
}: {
  suspectCheckedAt: string;
}) {
  const intl = useIntl();
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
      <UnreliableIcon
        hint={intl.formatMessage(
          { id: "rank.table.unreliable.noDataHint" },
          {
            date: intl.formatDate(parseRankTimestamp(suspectCheckedAt), {
              dateStyle: "medium",
            }),
          },
        )}
      />
      {intl.formatMessage({ id: "rank.table.unreliable.noData" })}
    </span>
  );
}

/** Instead of a position for one past check in the history views. */
export function UnusualResultsMark() {
  const intl = useIntl();
  return (
    <UnreliableIcon
      hint={intl.formatMessage({ id: "rank.charts.unusualResultsHint" })}
    />
  );
}

function UnreliableIcon({ hint }: { hint: string }) {
  return (
    <Tooltip content={hint} className="align-middle">
      <span
        role="img"
        // Reachable from the keyboard, where the hint is the only explanation.
        tabIndex={0}
        className="inline-flex cursor-help rounded-sm text-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-amber-400"
        aria-label={hint}
      >
        <TriangleAlert className="size-3.5" aria-hidden />
      </span>
    </Tooltip>
  );
}
