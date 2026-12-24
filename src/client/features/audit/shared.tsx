import { useIntl } from "react-intl";
import { Badge } from "@/client/ui/badge";
import { Spinner } from "@/client/ui/spinner";
import { cn } from "@/client/ui/lib/utils";
import { classifyPageStatus } from "@/shared/http-status";

export function extractPathname(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

export function extractHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * D1 hands back `current_timestamp` as `"YYYY-MM-DD HH:MM:SS"` in **UTC** with
 * no zone marker, which `new Date(…)` reads as local time — so an audit started
 * at 06:03 UTC printed as 06:03 in Hanoi, seven hours early. Normalising here
 * keeps every audit timestamp on one parse, and callers format it through
 * `intl.formatDate`, so the rendering follows the active locale instead of a
 * hardcoded `en-US`.
 *
 * `started_at` is a plain `text` column, though, and callers outside the D1
 * default (tests, backfills) write it as a full ISO string with its own zone
 * designator (`Z` or `±HH:MM`). Appending `Z` to one of those produces
 * `"…ZZ"` or `"…+07:00Z"`, both `Invalid Date`. Only the zone-less D1 shape
 * needs the marker added; anything already zoned passes through untouched.
 */
export function parseAuditTimestamp(dateStr: string): Date {
  const hasZoneDesignator = /(?:Z|[+-]\d{2}:\d{2})$/.test(dateStr);
  if (hasZoneDesignator) {
    return new Date(dateStr);
  }
  return new Date(dateStr.replace(" ", "T") + "Z");
}

// A rough time-remaining estimate for the crawl progress card. Uses the
// observed crawl rate (pages per elapsed ms), which already amortises the
// step.sleep pauses that have already happened, so it self-corrects as the
// crawl runs. Only meaningful once pages are landing against a known total;
// before that (or during discovery) it returns a soft "estimating" state so
// the card isn't blank while the user waits. Returns a discriminated result
// instead of a formatted sentence: the caller renders it through react-intl,
// and an English sentence baked in here could not be translated.
type CrawlEta =
  | { kind: "eta"; minutes: number }
  | { kind: "eta_seconds"; seconds: number }
  | { kind: "estimating" };

export function buildCrawlEta(status: {
  pagesCrawled: number;
  pagesTotal: number;
  currentPhase: string | null;
  startedAt: string;
}): CrawlEta | null {
  if (
    status.currentPhase === "crawling" &&
    status.pagesCrawled > 0 &&
    status.pagesTotal > status.pagesCrawled
  ) {
    const startedMs = parseAuditTimestamp(status.startedAt).getTime();
    const elapsedMs = Date.now() - startedMs;
    if (Number.isFinite(startedMs) && elapsedMs > 0) {
      const remaining = status.pagesTotal - status.pagesCrawled;
      const etaMs = (elapsedMs / status.pagesCrawled) * remaining;
      const mins = Math.round(etaMs / 60_000);
      return mins >= 1
        ? { kind: "eta", minutes: mins }
        : {
            kind: "eta_seconds",
            seconds: Math.max(5, Math.round(etaMs / 1_000)),
          };
    }
  }
  if (
    status.currentPhase === "discovery" ||
    (status.currentPhase === "crawling" && status.pagesCrawled === 0)
  ) {
    return { kind: "estimating" };
  }
  return null;
}

export function StatusBadge({ status }: { status: string }) {
  const intl = useIntl();

  if (status === "running") {
    return (
      <Badge tone="info" icon={<Spinner label="" />}>
        {intl.formatMessage({ id: "audit.chrome.status.running" })}
      </Badge>
    );
  }

  if (status === "completed") {
    return (
      <Badge tone="success" dot>
        {intl.formatMessage({ id: "audit.chrome.status.done" })}
      </Badge>
    );
  }

  return (
    <Badge tone="danger" dot>
      {intl.formatMessage({ id: "audit.chrome.status.failed" })}
    </Badge>
  );
}

/**
 * Colour follows who owns the problem, not the numeric range: a 429 is our crawl
 * being rate-limited, so it reads as a warning about the reading rather than an
 * error found on the site. Same split the crawl summary and the status filter use.
 */
export function HttpStatusBadge({ code }: { code: number | null }) {
  if (!code) return <Badge>-</Badge>;
  const statusClass = classifyPageStatus(code);
  if (statusClass === "ok") return <Badge tone="success">{code}</Badge>;
  if (statusClass === "redirect" || statusClass === "throttled") {
    return <Badge tone="warning">{code}</Badge>;
  }
  return <Badge tone="danger">{code}</Badge>;
}

export function LighthouseScoreBadge({ score }: { score: number | null }) {
  if (score == null) return <EmptyCell />;
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium tabular-nums">
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          score >= 90
            ? "bg-emerald-500"
            : score >= 50
              ? "bg-amber-500"
              : "bg-red-500",
        )}
      />
      {score}
    </span>
  );
}

/** A value nobody measured. */
export function EmptyCell() {
  return <span className="text-muted-foreground/60">-</span>;
}
