import { useRef, type ReactNode } from "react";
import {
  EchoField,
  echoOnPress,
  type EchoFieldHandle,
} from "@/landing/echo-field";
import { Arrow, Github, Plus } from "@/landing/icons";
import { installPath, LINKS } from "@/landing/links";

/** The two things a visitor can do: install EchoSEO or read its source. */
export function InstallActions({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex flex-wrap gap-3">
      <a
        href={installPath("en")}
        className={`land-btn ${dark ? "land-btn-mint" : "land-btn-brand"}`}
      >
        Install it free
        <Arrow />
      </a>
      <a
        href={LINKS.repo}
        className={`land-btn ${dark ? "land-btn-ghost" : "land-btn-line"}`}
      >
        <Github />
        View source
      </a>
    </div>
  );
}

/** Opens every subpage on the dark ground of the home page. */
export function PageHero({
  title,
  lead,
  parent,
  actions = <InstallActions dark />,
  children,
}: {
  title: string;
  lead: ReactNode;
  parent?: { label: string; href: string };
  actions?: ReactNode;
  /** A picture or panel that sits across the edge of the dark area. */
  children?: ReactNode;
}) {
  const field = useRef<EchoFieldHandle>(null);
  return (
    <section
      className="relative isolate overflow-hidden bg-deep text-white"
      onPointerDown={(event) => echoOnPress(field.current)(event)}
    >
      <EchoField ref={field} className="-z-20" />
      {children ? (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-20 bg-paper sm:h-48"
        />
      ) : null}
      <div
        className={`land-wrap pt-10 sm:pt-16 ${children ? "" : "pb-14 sm:pb-20"}`}
      >
        {parent ? (
          <a
            href={parent.href}
            className="land-focus-light -mt-3 mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-[15px] text-white/75 transition-colors hover:text-white"
          >
            <Arrow className="rotate-180" />
            {parent.label}
          </a>
        ) : null}
        <div className="grid gap-x-14 gap-y-7 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-end">
          <h1 className="land-rise max-w-[17ch] font-display text-[clamp(2.35rem,5.4vw,4.5rem)] leading-[1.06] font-semibold tracking-[-0.02em] text-balance">
            {title}
          </h1>
          <div className="land-rise" style={{ animationDelay: "120ms" }}>
            <p className="text-[17px] leading-relaxed text-pretty text-white/80">
              {lead}
            </p>
            {actions ? <div className="mt-6">{actions}</div> : null}
          </div>
        </div>
        {children ? <div className="mt-10 sm:mt-14">{children}</div> : null}
      </div>
    </section>
  );
}

/** A real screenshot, 1440 by 900. */
export function Screenshot({ src, alt }: { src: string; alt: string }) {
  return (
    <img
      src={src}
      alt={alt}
      width={1440}
      height={900}
      decoding="async"
      className="aspect-[1440/900] w-full rounded-xl bg-white object-cover object-top text-ink-2 shadow-card sm:rounded-2xl"
    />
  );
}

export type Question = { question: string; answer: ReactNode };

export function Questions({
  title = "Questions",
  items,
}: {
  title?: string;
  items: Question[];
}) {
  return (
    <section className="land-section">
      <div className="land-wrap grid gap-x-16 gap-y-8 lg:grid-cols-[5fr_7fr]">
        <h2 className="land-title">{title}</h2>
        <div>
          {items.map((item) => (
            <details
              key={item.question}
              name="questions"
              className="land-details group border-t border-line last:border-b"
            >
              <summary className="land-focus flex cursor-pointer list-none items-center justify-between gap-6 rounded-lg py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {item.question}
                <Plus className="size-5 shrink-0 text-ink-2 transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="max-w-[62ch] pb-6 text-ink-2">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The last thing on a page: what to read next, and how to start. */
export function ClosingCta({
  title = "Run it on your machine.",
  text = "Four commands, no account, no card. Your data stays with you.",
  links = [],
}: {
  title?: string;
  text?: string;
  links?: { label: string; href: string }[];
}) {
  return (
    <section className="land-section border-t border-line bg-white">
      <div className="land-wrap grid gap-x-16 gap-y-10 lg:grid-cols-[7fr_5fr]">
        <div>
          <h2 className="land-title">{title}</h2>
          <p className="land-lead mb-7 text-ink-2">{text}</p>
          <InstallActions />
        </div>
        {links.length > 0 ? (
          <nav aria-label="Related pages" className="self-end">
            <ul>
              {links.map((link) => (
                <li
                  key={link.href}
                  className="border-t border-line last:border-b"
                >
                  <a
                    href={link.href}
                    className="land-focus group flex min-h-14 items-center justify-between gap-4 rounded-lg text-lg font-medium transition-colors hover:text-brand"
                  >
                    {link.label}
                    <Arrow className="shrink-0 text-ink-2 transition-transform group-hover:translate-x-1 group-hover:text-brand" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </section>
  );
}
