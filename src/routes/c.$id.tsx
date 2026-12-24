import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Unlink } from "lucide-react";
import {
  FREE_SEO_CHECK_CHECK_PATH,
  FREE_SEO_CHECK_LANDING_PATH,
  FREE_SEO_CHECK_VI_LANDING_PATH,
} from "@/shared/free-seo-check";
import type { Locale } from "@/client/i18n/config";
import { CHECK_RESULT_COPY } from "@/client/features/free-seo-check/check-result-copy";
import { LiteReportView } from "@/client/features/free-seo-check/LiteReportView";
import { formatScanDate } from "@/client/features/free-seo-check/report-format";
import { LANDING_COPY } from "@/client/features/free-seo-check/landing-copy";
import { PublicShell } from "@/client/features/free-seo-check/PublicShell";
import { ReportGhost } from "@/client/features/free-seo-check/ReportSkeleton";
import { ShareLinkRow } from "@/client/features/free-seo-check/ShareLinkRow";
import { buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";
import {
  peekCheckView,
  takeCheckView,
  type CheckView,
} from "@/client/features/free-seo-check/check-view-cache";

// A check link is a bearer capability — anyone holding it sees the frozen
// result. The response also carries `Referrer-Policy: no-referrer` +
// `X-Robots-Tag: noindex` and the server-injected OG tags (server.ts,
// `fetchSharedCheckPage`); these metas are the in-document half of the same
// rule. Deliberately NOT in robots.txt — a Disallow would stop unfurl bots
// from reading the OG tags.
export const Route = createFileRoute("/c/$id")({
  head: () => ({
    meta: [
      // Deliberately English: head() runs before the snapshot (and its locale)
      // arrives, and this is only the tab title of a noindex page. The share
      // card title (score + domain) is injected server-side.
      { title: "SEO check result — EchoSEO" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: SharedCheckPage,
});

type PageState =
  | { kind: "loading" }
  | { kind: "view"; view: CheckView }
  // The raw API error code — mapped to a message at render time so it follows
  // the page's locale rather than freezing the language at fetch time.
  | { kind: "error"; code: string };

function SharedCheckPage() {
  const { id } = Route.useParams();
  // Seeded by the landing's hand-off? Render it on the first paint — no loading
  // flash and no re-fetch of a report the check just produced. `peek` (not
  // `take`) keeps this initializer pure; the effect below consumes the seed.
  const [state, setState] = useState<PageState>(() => {
    const seeded = peekCheckView(id);
    return seeded ? { kind: "view", view: seeded } : { kind: "loading" };
  });

  // The snapshot carries the requester's language; until it arrives (or when
  // the load failed) there is no locale to honor, so English is the transient
  // default.
  const locale: Locale = state.kind === "view" ? state.view.locale : "en";
  const copy = CHECK_RESULT_COPY[locale].reportPage;
  const landingPath =
    locale === "vi"
      ? FREE_SEO_CHECK_VI_LANDING_PATH
      : FREE_SEO_CHECK_LANDING_PATH;

  // One fetch, no polling: unlike a Deep report, a snapshot either exists in
  // full or not at all — there is no pending state to wait out.
  useEffect(() => {
    // The landing seeded this id — the report is already in state, so consume
    // the hand-off and skip the fetch (and its loading flash). A missing seed
    // (direct visit, refresh, forwarded link, or an id change) falls through to
    // the authoritative fetch below.
    if (takeCheckView(id)) return;

    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(
          `${FREE_SEO_CHECK_CHECK_PATH}?id=${encodeURIComponent(id)}`,
        );
        if (cancelled) return;
        if (!response.ok) {
          const body = await response
            .json<{ error?: string }>()
            .catch(() => null);
          if (!cancelled) setState({ kind: "error", code: body?.error ?? "" });
          return;
        }
        const view: CheckView = await response.json();
        if (!cancelled) setState({ kind: "view", view });
      } catch {
        if (!cancelled) setState({ kind: "error", code: "" });
      }
    }

    setState({ kind: "loading" });
    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // The same shell as `/r/{id}`: brand chrome above, legal links below, so a
  // forwarded link arrives with a mark of who made the report.
  return (
    <PublicShell
      locale={locale}
      footerLine={copy.footerLine}
      action={
        <a href={landingPath} className={buttonClass("secondary")}>
          {copy.headerCta}
        </a>
      }
    >
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-16 sm:px-6 sm:pt-10">
        <CheckBody
          id={id}
          state={state}
          locale={locale}
          landingPath={landingPath}
        />
      </main>
    </PublicShell>
  );
}

function CheckBody({
  id,
  state,
  locale,
  landingPath,
}: {
  id: string;
  state: PageState;
  locale: Locale;
  landingPath: string;
}) {
  const copy = CHECK_RESULT_COPY[locale];

  if (state.kind === "loading") {
    return (
      <>
        <p className="mb-6 text-sm text-muted-foreground" role="status">
          {copy.reportPage.loading}
        </p>
        <ReportGhost />
      </>
    );
  }

  if (state.kind === "error") {
    return (
      <Empty
        size="lg"
        icon={<Unlink />}
        title={
          copy.reportPage.errors[state.code] ?? copy.reportPage.errorDefault
        }
        actions={
          <a href={landingPath} className={buttonClass("primary", "lg")}>
            {copy.reportPage.headerCta}
          </a>
        }
      />
    );
  }

  const { view } = state;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {LANDING_COPY[locale].reportHeading}
          </h1>
          {/* When this check ran — the one fact that separates a frozen
              snapshot from a live re-check. */}
          <p className="mt-1 text-sm text-muted-foreground">
            {copy.reportBand.scanned(formatScanDate(view.createdAt, locale))}
          </p>
        </div>
        <div className="min-w-0 lg:w-[34rem]">
          <ShareLinkRow checkId={id} locale={locale} />
        </div>
      </div>
      {/* The exact component the landing renders inline — it neither knows nor
          cares whether the report came from the POST response or a snapshot.
          Includes the Deep form/pitch, driven by the per-read availability.
          Except: no eager dual capture mount here — every share-view would
          spend render-ceiling slots on a check its reader didn't run. */}
      <LiteReportView
        report={view.report}
        deepAvailable={view.deepAvailable}
        locale={locale}
        warmInactiveStrategy={false}
        headingLevel="h2"
      />
    </div>
  );
}
