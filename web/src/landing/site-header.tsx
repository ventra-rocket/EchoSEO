import { useEffect, useRef, useState } from "react";
import { EchoSeoLogo } from "@/components/echoseo-logo";
import type { LandingCopy } from "./copy";
import { Cross, Github, Menu } from "./icons";
import { homePath, installPath, LINKS, type Locale } from "./links";

const LOCALES: { id: Locale; label: string; name: string }[] = [
  { id: "en", label: "EN", name: "English" },
  { id: "vi", label: "VI", name: "Tiếng Việt" },
];

export function SiteHeader({
  copy,
  locale,
}: {
  copy: LandingCopy;
  locale: Locale;
}) {
  const t = copy.nav;
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const languages = (
    <div role="group" aria-label={t.language} className="flex gap-0.5">
      {LOCALES.map(({ id, label, name }) => (
        <a
          key={id}
          href={homePath(id)}
          hrefLang={id}
          aria-label={name}
          aria-current={id === locale ? "true" : undefined}
          className={`land-focus-light grid h-9 min-w-9 place-items-center rounded-lg px-1.5 text-sm font-medium transition-colors ${id === locale ? "bg-white/12 text-white" : "text-white/70 hover:text-white"}`}
        >
          {label}
        </a>
      ))}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 bg-deep text-white">
      <div className="mx-auto flex h-16 max-w-[78rem] items-center gap-6 px-5 sm:px-8">
        <a
          href={homePath(locale)}
          aria-label="EchoSEO"
          className="land-focus-light rounded-lg"
        >
          <EchoSeoLogo variant="lockup" className="text-lg" />
        </a>
        <nav
          aria-label={t.label}
          className="ml-2 hidden items-center gap-1 lg:flex"
        >
          {t.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="land-focus-light rounded-lg px-3 py-2 text-[15px] text-white/75 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          {languages}
          <a
            href={LINKS.repo}
            className="land-focus-light flex items-center gap-2 rounded-lg px-2 py-2 text-[15px] text-white/75 transition-colors hover:text-white"
          >
            <Github />
            {t.source}
          </a>
          <a
            href={installPath(locale)}
            className="land-btn land-btn-mint land-btn-sm"
          >
            {t.install}
          </a>
        </div>
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? t.menuClose : t.menuOpen}
          onClick={() => setOpen((is) => !is)}
          className="land-focus-light -mr-2 ml-auto grid size-11 cursor-pointer place-items-center rounded-lg lg:hidden"
        >
          {open ? (
            <Cross width={22} height={22} />
          ) : (
            <Menu width={22} height={22} />
          )}
        </button>
      </div>
      {open ? (
        <div
          id="site-menu"
          className="land-view border-t border-white/12 px-5 pt-3 pb-6 sm:px-8 lg:hidden"
        >
          <nav aria-label={t.label} className="grid">
            {[...t.links, { label: t.source, href: LINKS.repo }].map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="land-focus-light flex min-h-12 items-center rounded-lg text-lg text-white/90"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex items-center justify-between">
            {languages}
            <a
              href={installPath(locale)}
              onClick={() => setOpen(false)}
              className="land-btn land-btn-mint"
            >
              {t.install}
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
