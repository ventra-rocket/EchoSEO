import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Clock,
  Info,
  LoaderCircle,
  RotateCw,
  TriangleAlert,
  Unlink,
} from "lucide-react";
import type { ReportView } from "@/server/services/seo-check/report-view";
import {
  FREE_SEO_CHECK_LANDING_PATH,
  FREE_SEO_CHECK_REPORT_PATH,
  FREE_SEO_CHECK_VI_LANDING_PATH,
} from "@/shared/free-seo-check";
import type { Locale } from "@/client/i18n/config";
import { CHECK_RESULT_COPY } from "@/client/features/free-seo-check/check-result-copy";
import { DeepReportView } from "@/client/features/free-seo-check/DeepReportView";
import { PublicShell } from "@/client/features/free-seo-check/PublicShell";
import { ReportGhost } from "@/client/features/free-seo-check/ReportSkeleton";
import { Button, buttonClass } from "@/client/ui/button";
import { Empty } from "@/client/ui/empty";

// A report link is a bearer capability — anyone holding it can read the report.
// The response also carries `Referrer-Policy: no-referrer` + `X-Robots-Tag:
// noindex` (server.ts) and robots.txt disallows /r/; these metas are the
// in-document half of the same rule.
export const Route = createFileRoute("/r/$id")({
  head: () => ({
    meta: [
      // Deliberately English: head() runs before the report (and its locale)
      // is fetched, and this is only the tab title of a noindex page.
      { title: "Your deep SEO report — EchoSEO" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: SharedReportPage,
});

/** Matches the report's own ~8s runtime without hammering the read budget. */
const POLL_INTERVAL_MS = 5_000;
/** Stop after ~2 min and hand the visitor a manual refresh instead. */
const MAX_POLLS = 24;

type PageState =
  | { kind: "loading" }
  | { kind: "view"; view: ReportView }
  | { kind: "stalled" }
  // The raw API error code — mapped to a message at render time so it follows
  // the page's locale rather than freezing the language at fetch time.
  | { kind: "error"; code: string };

function SharedReportPage() {
  const { id } = Route.useParams();
  const [state, setState] = useState<PageState>({ kind: "loading" });
  const pollCountRef = useRef(0);

  // The report row carries the requester's language; until it arrives (or when
  // the load failed) there is no locale to honor, so English is the transient
  // default.
  const locale: Locale = state.kind === "view" ? state.view.locale : "en";
  const copy = CHECK_RESULT_COPY[locale].reportPage;
  const landingPath =
    locale === "vi"
      ? FREE_SEO_CHECK_VI_LANDING_PATH
      : FREE_SEO_CHECK_LANDING_PATH;

  const load = useCallback(async (): Promise<ReportView | null> => {
    try {
      const response = await fetch(
        `${FREE_SEO_CHECK_REPORT_PATH}?id=${encodeURIComponent(id)}`,
      );
      if (!response.ok) {
        const body = await response
          .json<{ error?: string }>()
          .catch(() => null);
        setState({ kind: "error", code: body?.error ?? "" });
        return null;
      }
      const view: ReportView = await response.json();
      setState({ kind: "view", view });
      return view;
    } catch {
      setState({ kind: "error", code: "" });
      return null;
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Each report gets its own poll budget — navigating to a second link must
    // not inherit the first one's spent count and stall immediately.
    pollCountRef.current = 0;

    async function poll() {
      const view = await load();
      if (cancelled || !view || view.status !== "pending") return;

      pollCountRef.current += 1;
      if (pollCountRef.current >= MAX_POLLS) {
        setState({ kind: "stalled" });
        return;
      }
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    }

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [load]);

  // The same shell as the landing, so a forwarded link arrives with the brand
  // that made the report.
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
        <ReportBody state={state} locale={locale} />

        <div className="mt-10 flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6 md:flex-row md:items-center md:justify-between md:gap-10">
          <div>
            <p className="text-lg font-semibold tracking-tight">
              {copy.ctaHeading}
            </p>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground">
              {copy.ctaBody}
            </p>
          </div>
          {/* Two intents, honestly separated: the primary cashes the
              heading's promise (the product), the other repeats the tool. */}
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <a href={landingPath} className={buttonClass("primary", "lg")}>
              {copy.ctaPrimary}
            </a>
            <a href={landingPath} className={buttonClass("secondary", "lg")}>
              {copy.ctaLink}
            </a>
          </div>
        </div>
      </main>
    </PublicShell>
  );
}

function ReportBody({ state, locale }: { state: PageState; locale: Locale }) {
  const copy = CHECK_RESULT_COPY[locale].reportPage;

  if (state.kind === "loading") {
    return (
      <>
        <p className="mb-6 text-sm text-muted-foreground" role="status">
          {copy.loading}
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
        title={copy.errors[state.code] ?? copy.errorDefault}
      />
    );
  }

  if (state.kind === "stalled") {
    return (
      <Empty
        size="lg"
        icon={<Clock />}
        title={copy.stalledBody}
        actions={
          <Button
            size="lg"
            icon={<RotateCw />}
            onClick={() => window.location.reload()}
          >
            {copy.stalledRefresh}
          </Button>
        }
      />
    );
  }

  const { view } = state;

  if (view.status === "pending") {
    return (
      <Empty
        size="lg"
        role="status"
        icon={
          <LoaderCircle className="animate-spin motion-reduce:animate-none" />
        }
        title={copy.pendingTitle}
        description={copy.pendingHint}
      />
    );
  }

  if (view.status === "failed") {
    return (
      <Empty
        size="lg"
        icon={<TriangleAlert />}
        // Translate the specific server message (kill-switch/quota) when we
        // recognize it — those carry actionable guidance ("try again
        // tomorrow") — and fall back to the generic line otherwise.
        title={copy.failedMessages[view.message] ?? copy.failedTitle}
        description={copy.failedHint}
      />
    );
  }

  return (
    <>
      {view.deduped ? (
        // The (domain, day) dedupe can resolve to another page of the same
        // site. Say so rather than passing it off as the exact page requested.
        <p className="mb-6 flex gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <Info
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          {copy.dedupedNotice}
        </p>
      ) : null}
      <DeepReportView report={view.report} locale={locale} />
    </>
  );
}
