import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { landingCopy } from "@/landing/copy";
import type { Locale } from "@/landing/links";
import { SiteFooter } from "@/landing/site-footer";
import { SiteHeader } from "@/landing/site-header";

export const Route = createFileRoute("/_marketing")({
  component: MarketingLayout,
});

function localeFor(pathname: string): Locale {
  return pathname === "/vi" || pathname.startsWith("/vi/") ? "vi" : "en";
}

function MarketingLayout() {
  const { pathname } = useLocation();
  const locale = localeFor(pathname);
  const copy = landingCopy[locale];

  return (
    <div className="bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-mint focus:px-4 focus:py-2 focus:font-semibold focus:text-deep"
      >
        {copy.skip}
      </a>
      <SiteHeader copy={copy} locale={locale} />
      <main id="main">
        <Outlet />
      </main>
      <SiteFooter copy={copy} locale={locale} />
    </div>
  );
}
