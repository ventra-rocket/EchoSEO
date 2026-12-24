import { useState } from "react";
import type { LandingCopy } from "./copy";
import type { Locale } from "./links";

/**
 * A real screenshot in both themes under one draggable divider. The control is
 * a native range input, after the compare-slider of some-uiux.
 */
export function AppCompare({
  copy,
  locale,
}: {
  copy: LandingCopy;
  locale: Locale;
}) {
  const t = copy.app;
  const [at, setAt] = useState(56);
  const image = (theme: "light" | "dark") => ({
    src: `/landing/rank-tracking-${locale}-${theme}.webp`,
    width: 1440,
    height: 900,
    loading: "lazy" as const,
    decoding: "async" as const,
    draggable: false,
  });
  return (
    <section className="land-section">
      <div className="land-wrap">
        <div className="flex flex-wrap items-end justify-between gap-x-16">
          <h2 className="land-title max-w-[14ch]">{t.title}</h2>
          <p className="land-lead mt-4 max-w-[46ch]">{t.lead}</p>
        </div>
        <div className="land-lift relative mt-10 aspect-[1440/900] touch-pan-y overflow-hidden rounded-2xl shadow-card has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-brand">
          <img
            {...image("dark")}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
          <img
            {...image("light")}
            alt={t.alt}
            className="absolute inset-0 size-full object-cover"
            style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}
          />
          <span className="pointer-events-none absolute bottom-4 left-4 rounded-lg bg-white/90 px-3 py-1.5 text-sm font-medium text-ink">
            {t.light}
          </span>
          <span className="pointer-events-none absolute right-4 bottom-4 rounded-lg bg-black/70 px-3 py-1.5 text-sm font-medium text-white">
            {t.dark}
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-mint"
            style={{ left: `${at}%` }}
          >
            <span className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full bg-mint text-lg font-semibold text-deep shadow-lg">
              ‹›
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={at}
            onChange={(event) => setAt(Number(event.target.value))}
            aria-label={t.slider}
            aria-valuetext={`${t.light} ${at}%`}
            className="land-range absolute inset-0 size-full cursor-ew-resize"
          />
        </div>
      </div>
    </section>
  );
}
