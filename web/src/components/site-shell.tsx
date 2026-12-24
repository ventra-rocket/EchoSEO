import type { ReactNode } from "react";
import { landingCopy } from "@/landing/copy";
import { SiteFooter } from "@/landing/site-footer";
import { SiteHeader } from "@/landing/site-header";

/** Header and footer for pages outside the marketing layout: blog, docs, 404. */
export function SiteShell({ children }: { children: ReactNode }) {
  const copy = landingCopy.en;
  return (
    <div className="bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-mint focus:px-4 focus:py-2 focus:font-semibold focus:text-deep"
      >
        {copy.skip}
      </a>
      <SiteHeader copy={copy} locale="en" />
      <main id="main">{children}</main>
      <SiteFooter copy={copy} locale="en" />
    </div>
  );
}
