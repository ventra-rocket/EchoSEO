import { useEffect, useState } from "react";
import type { Locale } from "@/client/i18n/config";
import { Skeleton } from "@/client/ui/skeleton";
import { REPORT_COLUMNS } from "./report-layout";

/** The compact scan status per locale. One line — telling the visitor what is
 * happening is what shortens the perceived wait, and a single line does that
 * without a second moving surface competing with the shimmer. */
const SKELETON_COPY: Record<
  Locale,
  { scanning: (host: string) => string; aria: string }
> = {
  en: {
    scanning: (host) => `Analyzing ${host}…`,
    aria: "Scanning your page",
  },
  vi: {
    scanning: (host) => `Đang phân tích ${host}…`,
    aria: "Đang quét trang của bạn",
  },
};

/** How many ghost finding rows to draw — enough to fill the checks column at the
 * report's typical length without overshooting the fold. */
const GHOST_ROW_COUNT = 4;

/** Strip scheme and path so the status line reads a bare host, the way the real
 * report labels the site. Falls back to the trimmed input mid-typo. */
function displayHost(url: string): string {
  const trimmed = url.trim();
  return (
    trimmed
      .replace(/^https?:\/\//i, "")
      .replace(/\/.*$/, "")
      .trim() || trimmed
  );
}

const CARD =
  "overflow-hidden rounded-2xl border border-border bg-card shadow-xs";

/**
 * A ghost of the Lite report. It mirrors the real one's shape — summary card,
 * findings, side column — so when the report lands it swaps in place instead
 * of the page collapsing or lurching. It carries no information, so it stays
 * out of the accessibility tree.
 */
export function ReportGhost() {
  return (
    <div aria-hidden="true" className="space-y-6">
      <div className={CARD}>
        <div className="grid items-center gap-6 p-5 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_minmax(17rem,20rem)] lg:gap-8">
          <Skeleton className="mx-auto size-36 rounded-full" />
          <div className="flex flex-col items-center gap-2.5 md:items-start">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-40" />
            <div className="mt-2 flex gap-1.5">
              <Skeleton className="h-5.5 w-16" />
              <Skeleton className="h-5.5 w-16" />
              <Skeleton className="h-5.5 w-20" />
            </div>
          </div>
          <div className="space-y-5 border-t border-border pt-5 md:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-1.5 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={REPORT_COLUMNS}>
        <div className={CARD}>
          <div className="border-b border-border px-5 py-4">
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="divide-y divide-border">
            {Array.from({ length: GHOST_ROW_COUNT }, (_, index) => (
              <div key={index} className="flex items-start gap-3 px-5 py-4">
                <Skeleton className="size-5 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
                <Skeleton className="h-5.5 w-12 shrink-0" />
              </div>
            ))}
          </div>
        </div>
        <div className={CARD}>
          <div className="space-y-3 p-5">
            <Skeleton className="size-9 rounded-xl" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The loading view: the report's ghost in the same section shell (width,
 * heading slot) the real report uses. The heading sits in the exact slot
 * `fsc-report-heading` will, so only the body swaps.
 */
export function ScanSection({
  url,
  locale,
  heading,
}: {
  url: string;
  locale: Locale;
  heading: string;
}) {
  const copy = SKELETON_COPY[locale];

  // Announce the scan exactly once. This live region mounts only now, and some
  // screen readers do not read a region that appears with its text already in
  // place, so fill it one commit after mount — the text mutation is what they
  // read.
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    setAnnouncement(copy.aria);
  }, [copy.aria]);

  return (
    <section
      aria-labelledby="fsc-scan-heading"
      className="mx-auto w-full max-w-6xl px-4 pt-12 pb-16 sm:px-6"
    >
      <h2
        id="fsc-scan-heading"
        className="scroll-mt-20 text-2xl font-semibold tracking-tight"
      >
        {heading}
      </h2>
      <p
        className="mt-1.5 mb-6 text-sm text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        <span className="sr-only">{announcement}</span>
        <span aria-hidden="true">{copy.scanning(displayHost(url))}</span>
      </p>
      <ReportGhost />
    </section>
  );
}
