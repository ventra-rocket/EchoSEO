import type { ReactNode } from "react";
import { Languages } from "lucide-react";
import { marketingHomeUrl } from "@/shared/free-seo-check";
import {
  LEGAL_PRIVACY_PATH_BY_LOCALE,
  LEGAL_TERMS_PATH_BY_LOCALE,
} from "@/shared/legal";
// One source for what the legal documents are called, shared with the pages
// themselves so the footer and the page headings cannot drift apart.
import { LEGAL_CHROME_COPY } from "@/client/features/legal/legal-chrome-copy";
import type { Locale } from "@/client/i18n/config";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import { buttonClass } from "@/client/ui/button";
import { cn, focusRing } from "@/client/ui/lib/utils";

const FOOTER_LINK = cn(
  "rounded-sm transition-colors hover:text-foreground",
  focusRing,
);

/**
 * The frame every public page sits in: brand and one action above, the product
 * line and legal links below. `html`/`body` are pinned (overflow: hidden in
 * app.css), so this element is the page's actual scroll container.
 *
 * These routes render outside the authenticated island and have no
 * IntlProvider above them: only kit parts that never call `useIntl` may be
 * used here (no `Badge`, `Alert`, `Input`, nor `Button` with `loading`).
 */
export function PublicShell({
  locale,
  action,
  footerLine,
  footerLinks,
  skipLink,
  children,
}: {
  locale: Locale;
  /** The one control in the header. */
  action?: ReactNode;
  footerLine?: string;
  /** Links after the two legal documents. */
  footerLinks?: { href: string; label: string }[];
  /** The keyboard user's first tab stop, before the header. */
  skipLink?: ReactNode;
  /** The page's `<main>`. */
  children: ReactNode;
}) {
  const chrome = LEGAL_CHROME_COPY[locale];
  const links = [
    {
      href: LEGAL_TERMS_PATH_BY_LOCALE[locale],
      label: chrome.termsLinkLabel,
    },
    {
      href: LEGAL_PRIVACY_PATH_BY_LOCALE[locale],
      label: chrome.privacyLinkLabel,
    },
    ...(footerLinks ?? []),
  ];

  return (
    <div className="relative h-full overflow-auto bg-background text-foreground">
      {skipLink}
      <div className="flex min-h-full flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            {/* Home is the marketing site on the apex, a separate origin from
                this app, so this is an absolute cross-origin link. */}
            <a
              href={marketingHomeUrl(locale)}
              aria-label={chrome.homeAria}
              className={cn("rounded-md", focusRing)}
            >
              <EchoSeoLogo variant="lockup" className="text-base" />
            </a>
            {action}
          </div>
        </header>

        {children}

        <footer className="mt-auto border-t border-border bg-card">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-[13px] text-muted-foreground sm:px-6 md:flex-row md:items-start md:justify-between md:gap-10">
            {footerLine ? (
              <p className="max-w-xl leading-relaxed text-pretty">
                {footerLine}
              </p>
            ) : null}
            <p className="flex shrink-0 flex-wrap gap-x-5 gap-y-2">
              {links.map((link) => (
                <a key={link.href} href={link.href} className={FOOTER_LINK}>
                  {link.label}
                </a>
              ))}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

/**
 * A plain full-page anchor, not a router Link: a language change swaps the URL,
 * the <head> and the hreflang identity, so a real navigation is correct.
 */
export function LanguageSwitch({
  href,
  locale,
  label,
  ariaLabel,
}: {
  href: string;
  /** The language being switched to. */
  locale: Locale;
  label: string;
  ariaLabel: string;
}) {
  return (
    <a
      href={href}
      hrefLang={locale}
      lang={locale}
      aria-label={ariaLabel}
      className={buttonClass("ghost", "md")}
    >
      <Languages aria-hidden="true" />
      {label}
    </a>
  );
}
