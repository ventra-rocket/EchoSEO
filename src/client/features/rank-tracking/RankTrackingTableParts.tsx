import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { FormattedMessage, useIntl, type IntlShape } from "react-intl";
import { buildCsv, downloadCsv } from "@/client/lib/csv";
import { exportTableToSheets } from "@/client/lib/exportToSheets";
import { Badge } from "@/client/ui/badge";
import { cn } from "@/client/ui/lib/utils";
import { formatExportTimestamp } from "./rankTimestamps";
import { LastReliableCheckMarker, NoReliableData } from "./UnreliableCheck";
import { captureClientEvent } from "@/client/lib/posthog";
import type {
  RankTrackingDeviceResult,
  RankTrackingRow,
} from "@/types/schemas/rank-tracking";

export function DeviceRankCell({
  result,
}: {
  result: RankTrackingDeviceResult;
}) {
  const { suspectCheckedAt, checkedAt } = result;
  if (!suspectCheckedAt) return <RankChange {...result} />;
  if (!checkedAt) return <NoReliableData suspectCheckedAt={suspectCheckedAt} />;
  return (
    <span className="inline-flex items-center gap-1.5">
      <RankChange {...result} />
      <LastReliableCheckMarker
        suspectCheckedAt={suspectCheckedAt}
        checkedAt={checkedAt}
      />
    </span>
  );
}

type PositionPair = Pick<
  RankTrackingDeviceResult,
  "position" | "previousPosition"
>;

function RankChange(pair: PositionPair) {
  const { position, previousPosition } = pair;
  if (position === null && previousPosition === null) return <NoValue />;
  return (
    <span className="inline-flex items-center gap-2">
      {/* A fixed box, so the positions of a column line up digit by digit. */}
      <span
        className={cn(
          "w-6 text-right tabular-nums",
          position === null
            ? "text-muted-foreground line-through"
            : "font-semibold",
        )}
      >
        {position ?? previousPosition}
      </span>
      <RankMove {...pair} />
    </span>
  );
}

/** How far a keyword moved since the check it is compared with, if it did. */
export function RankMove({ position, previousPosition }: PositionPair) {
  const intl = useIntl();
  if (previousPosition === null || position === previousPosition) return null;
  const before = intl.formatMessage(
    { id: "rank.table.rank.before" },
    { position: previousPosition },
  );
  if (position === null) {
    return (
      <Badge size="sm" tone="danger" title={before}>
        <FormattedMessage id="rank.table.rank.lost" />
      </Badge>
    );
  }
  const improved = position < previousPosition;
  const Arrow = improved ? ArrowUp : ArrowDown;
  return (
    <Badge
      size="sm"
      tone={improved ? "success" : "danger"}
      title={before}
      className="gap-0.5"
    >
      <Arrow aria-hidden />
      {intl.formatNumber(Math.abs(previousPosition - position))}
    </Badge>
  );
}

/** Nothing measured in this cell; `title` says why when there is more to say. */
export function NoValue({
  title,
  children = "–",
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <span
      className={cn("text-muted-foreground/70", title && "cursor-help")}
      title={title}
    >
      {children}
    </span>
  );
}

export function DeviceUrlCell({
  result,
  domain,
}: {
  result: RankTrackingDeviceResult;
  domain: string;
}) {
  if (!result.rankingUrl) return <NoValue />;
  return (
    <a
      href={toFullUrl(result.rankingUrl, domain)}
      target="_blank"
      rel="noopener noreferrer"
      className="block max-w-48 truncate text-[13px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      title={result.rankingUrl}
    >
      {toPath(result.rankingUrl)}
    </a>
  );
}

export function VolumeCell({ value }: { value: number | null }) {
  const intl = useIntl();
  if (value == null) return <NoValue />;
  return (
    <>
      {intl.formatNumber(value, {
        notation: "compact",
        maximumFractionDigits: 1,
      })}
    </>
  );
}

export function DifficultyCell({ value }: { value: number | null }) {
  if (value == null) return <NoValue />;
  return (
    <Badge
      size="sm"
      tone={value > 60 ? "danger" : value > 30 ? "warning" : "success"}
    >
      {value}
    </Badge>
  );
}

export function CpcCell({ value }: { value: number | null }) {
  const intl = useIntl();
  if (value == null) return <NoValue />;
  return (
    <>{intl.formatNumber(value, { style: "currency", currency: "USD" })}</>
  );
}

/**
 * The GscCountCell tooltip id for an absent keyword. Exported (not inlined) so
 * which variant applies is a pinned, testable contract: a `complete` read only
 * means Google was allowed to page through the whole query set — it is never
 * proof of zero, because Search Console omits anonymized (privacy-thresholded)
 * queries from the report at any read depth. Returns a message id rather than
 * English prose — GscCountCell resolves it through react-intl, so the "must not
 * claim a proof the read cannot make" wording lives once, in the catalog, in
 * both languages, instead of being baked into this helper.
 */
export function gscCountTooltip(
  complete: boolean,
):
  | "rank.table.gsc.tooltip.countComplete"
  | "rank.table.gsc.tooltip.countTruncated" {
  return complete
    ? "rank.table.gsc.tooltip.countComplete"
    : "rank.table.gsc.tooltip.countTruncated";
}

/** The GscPositionCell tooltip id for an absent keyword — see gscCountTooltip. */
export function gscPositionTooltip(
  complete: boolean,
):
  | "rank.table.gsc.tooltip.positionComplete"
  | "rank.table.gsc.tooltip.positionTruncated" {
  return complete
    ? "rank.table.gsc.tooltip.positionComplete"
    : "rank.table.gsc.tooltip.positionTruncated";
}

/**
 * A tracked keyword with no Search Console row means one of three things, and
 * `complete` rules out only one of them: if the read was truncated, we simply
 * never looked at that query — *unknown*. If the read was complete, either
 * Google recorded no impressions for it, or the query fell below Google's
 * anonymization threshold and was left out of the report entirely — GSC never
 * says which. The cell still shows 0 for a complete read, since that is by far
 * the common case and the one this feature exists to surface, but the tooltip
 * says so rather than claiming a proof the read cannot make.
 */
export function GscCountCell({
  value,
  complete,
}: {
  value: number | null | undefined;
  complete: boolean;
}) {
  const intl = useIntl();
  if (value == null) {
    return (
      <NoValue title={intl.formatMessage({ id: gscCountTooltip(complete) })}>
        {complete ? "0" : "?"}
      </NoValue>
    );
  }
  return (
    <>
      {intl.formatNumber(value, {
        notation: "compact",
        maximumFractionDigits: 1,
      })}
    </>
  );
}

/** An average over the window. Never a live SERP rank, so no zero substitute. */
export function GscPositionCell({
  value,
  complete,
}: {
  value: number | null | undefined;
  complete: boolean;
}) {
  const intl = useIntl();
  if (value == null) {
    return (
      <NoValue
        title={intl.formatMessage({ id: gscPositionTooltip(complete) })}
      />
    );
  }
  return (
    <>
      {intl.formatNumber(value, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}
    </>
  );
}

/** Numeric change for CSV export — numbers bypass the CSV formula-injection sanitizer */
export function csvChange(
  current: number | null,
  previous: number | null,
): number | string {
  if (previous === null) return current !== null ? "new" : "";
  if (current === null) return "lost";
  return previous - current;
}

/**
 * What the exported file has to say about the Search Console columns to stand
 * on its own: the window the numbers cover, and whether a keyword's absence
 * from the read is Google reporting nothing for it (written as 0) or the read
 * never reaching that query at all (left blank). A CSV travels to people who
 * never saw the table it came from.
 */
export interface RankTrackingGscExport {
  window: { from: string; to: string };
  complete: boolean;
}

// Headers and cell values below stay English/raw regardless of UI locale — a
// spreadsheet is an interchange artifact, not a translated UI surface. Matches
// src/client/features/audit/results/export.ts's PAGES_HEADERS/PERFORMANCE_HEADERS,
// which keep the same convention while their on-screen tables render Vietnamese.
export function buildRankTrackingExport(
  sorted: RankTrackingRow[],
  showDesktop: boolean,
  showMobile: boolean,
  gsc: RankTrackingGscExport | null = null,
): { headers: string[]; rows: (string | number)[][] } {
  const gscWindow = gsc ? `${gsc.window.from}..${gsc.window.to}` : "";
  const headers = [
    "Keyword",
    "Volume",
    "KD",
    "CPC",
    ...(showDesktop
      ? [
          "Desktop Position",
          "Desktop Change",
          "Desktop URL",
          "Desktop SERP Features",
          "Desktop Checked At (UTC)",
          "Desktop Newer Unreliable Check At (UTC)",
        ]
      : []),
    ...(showMobile
      ? [
          "Mobile Position",
          "Mobile Change",
          "Mobile URL",
          "Mobile SERP Features",
          "Mobile Checked At (UTC)",
          "Mobile Newer Unreliable Check At (UTC)",
        ]
      : []),
    ...(gsc
      ? [
          `GSC Clicks (${gscWindow})`,
          `GSC Impressions (${gscWindow})`,
          `GSC Avg Position (${gscWindow})`,
        ]
      : []),
  ];
  // Emit empty cells (not "Not ranking" strings) so Sheets infers a numeric
  // column type and the user can sort by position.
  const rows = sorted.map((row) => [
    row.keyword,
    row.searchVolume ?? "",
    row.keywordDifficulty ?? "",
    row.cpc ?? "",
    ...(showDesktop
      ? [
          row.desktop.position ?? "",
          csvChange(row.desktop.position, row.desktop.previousPosition),
          row.desktop.rankingUrl ?? "",
          row.desktop.serpFeatures.join(", "),
          row.desktop.checkedAt
            ? formatExportTimestamp(row.desktop.checkedAt)
            : "",
          row.desktop.suspectCheckedAt
            ? formatExportTimestamp(row.desktop.suspectCheckedAt)
            : "",
        ]
      : []),
    ...(showMobile
      ? [
          row.mobile.position ?? "",
          csvChange(row.mobile.position, row.mobile.previousPosition),
          row.mobile.rankingUrl ?? "",
          row.mobile.serpFeatures.join(", "),
          row.mobile.checkedAt
            ? formatExportTimestamp(row.mobile.checkedAt)
            : "",
          row.mobile.suspectCheckedAt
            ? formatExportTimestamp(row.mobile.suspectCheckedAt)
            : "",
        ]
      : []),
    // A truncated read leaves the cell empty rather than zero: the difference
    // between "Google recorded nothing" and "we never asked about this query".
    ...(gsc
      ? [
          row.gsc?.clicks ?? (gsc.complete ? 0 : ""),
          row.gsc?.impressions ?? (gsc.complete ? 0 : ""),
          row.gsc ? Number(row.gsc.position.toFixed(1)) : "",
        ]
      : []),
  ]);
  return { headers, rows };
}

export function exportRankTrackingToSheets(
  sorted: RankTrackingRow[],
  showDesktop: boolean,
  showMobile: boolean,
  gsc: RankTrackingGscExport | null = null,
) {
  const { headers, rows } = buildRankTrackingExport(
    sorted,
    showDesktop,
    showMobile,
    gsc,
  );
  void exportTableToSheets({ headers, rows, feature: "rank_tracking" });
}

export function exportRankTrackingCsv({
  sorted,
  showDesktop,
  showMobile,
  domain,
  gsc = null,
  intl,
}: {
  sorted: RankTrackingRow[];
  showDesktop: boolean;
  showMobile: boolean;
  domain: string;
  gsc?: RankTrackingGscExport | null;
  /** Only used for the "nothing to export" toast below — a plain function has
   *  no hook context of its own, so the caller's `useIntl()` result is threaded
   *  in as data rather than this file calling `useIntl()` outside a component
   *  (precedent: `getLaunchValidationErrors` in
   *  src/client/features/audit/launch/useLaunchController.ts). Headers and cell
   *  values themselves stay English/raw regardless of locale, so nothing else
   *  in this export path needs it. */
  intl: IntlShape;
}) {
  if (sorted.length === 0) {
    toast.error(intl.formatMessage({ id: "rank.table.export.noData" }));
    return;
  }
  const { headers, rows } = buildRankTrackingExport(
    sorted,
    showDesktop,
    showMobile,
    gsc,
  );
  // CSV file download keeps cents-formatted CPC for human readability;
  // clipboard/Sheets export uses raw numbers (see buildRankTrackingExport).
  const csvRows = rows.map((row) =>
    row.map((cell, idx) =>
      idx === 3 && typeof cell === "number" ? cell.toFixed(2) : cell,
    ),
  );
  downloadCsv(`rank-tracking-${domain}.csv`, buildCsv(headers, csvRows));
  captureClientEvent("rank_tracking:export_csv");
}

function toPath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function toFullUrl(url: string, domain: string): string {
  if (url.startsWith("http")) return url;
  return `https://${domain}${url}`;
}
