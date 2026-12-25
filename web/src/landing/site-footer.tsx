import { useRef } from "react";
import {
  LEGAL_PRIVACY_PATH_BY_LOCALE,
  LEGAL_TERMS_PATH_BY_LOCALE,
} from "../../../src/shared/legal";
import type { LandingCopy } from "./copy";
import { EchoField, echoOnPress, type EchoFieldHandle } from "./echo-field";
import { homePath, installPath, LINKS, type Locale } from "./links";

/** Closes every marketing page: links, credits, and the name in echo. */
export function SiteFooter({
  copy,
  locale,
}: {
  copy: LandingCopy;
  locale: Locale;
}) {
  const t = copy.footer;
  const field = useRef<EchoFieldHandle>(null);
  const home = homePath(locale);
  const columns = [
    {
      title: t.product,
      links: [
        ...copy.nav.links.filter((link) => link.href.startsWith(`${home}#`)),
        { label: copy.nav.install, href: installPath(locale) },
        ...(locale === "en"
          ? [
              { label: "Features", href: "/features" },
              { label: "Pricing", href: "/pricing" },
            ]
          : []),
      ],
    },
    {
      title: t.resources,
      links: [
        { label: "Docs", href: "/docs" },
        { label: "Blog", href: "/blogs" },
        { label: "MCP", href: "/docs/mcp" },
        { label: "Search Console MCP", href: "/google-search-console-mcp" },
      ],
    },
    {
      title: t.project,
      links: [
        { label: "GitHub", href: LINKS.repo },
        { label: "Roadmap", href: LINKS.roadmap },
        { label: "MIT License", href: LINKS.license },
        { label: t.built, href: LINKS.upstream },
        { label: t.company, href: LINKS.company },
        { label: t.privacy, href: LEGAL_PRIVACY_PATH_BY_LOCALE[locale] },
        { label: t.terms, href: LEGAL_TERMS_PATH_BY_LOCALE[locale] },
      ],
    },
  ];
  return (
    <footer
      className="relative isolate overflow-hidden bg-deep text-white"
      onPointerDown={(event) => echoOnPress(field.current)(event)}
    >
      <EchoField ref={field} className="-z-10" />
      <div className="mx-auto grid max-w-[78rem] gap-x-10 gap-y-10 px-5 pt-16 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <p className="max-w-[18ch] font-display text-2xl leading-snug font-semibold text-balance">
          {t.tagline}
        </p>
        {columns.map((column) => (
          <div key={column.title}>
            <h2 className="text-sm text-white/65">{column.title}</h2>
            <ul className="mt-3 grid gap-1">
              {column.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="land-focus-light inline-block rounded py-1 text-[15px] text-white/90 underline-offset-4 hover:text-mint hover:underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p
        aria-hidden="true"
        className="mt-10 -mb-[0.23em] text-center font-display text-[25.5vw] leading-none font-bold tracking-[-0.045em] text-white/[0.07] select-none"
      >
        EchoSEO
      </p>
    </footer>
  );
}
