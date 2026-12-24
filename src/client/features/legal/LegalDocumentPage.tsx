/**
 * Renders one legal document. Both `/terms-and-conditions` and `/privacy` are
 * public, server-rendered routes, so this component stays deliberately plain: no
 * data fetching, no session, no client state. That is what keeps it safe to
 * render outside the authenticated island in `__root.tsx` — see the invariant
 * test in `shared/free-seo-check.test.ts`, which fails if a public file ever
 * imports the shared query or auth client.
 */
import { LEGAL_LAST_UPDATED } from "@/shared/legal";
import {
  FREE_SEO_CHECK_LANDING_PATH,
  FREE_SEO_CHECK_VI_LANDING_PATH,
} from "@/shared/free-seo-check";
import type { Locale } from "@/client/i18n/config";
import {
  LanguageSwitch,
  PublicShell,
} from "@/client/features/free-seo-check/PublicShell";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { LEGAL_CHROME_COPY } from "./legal-chrome-copy";
import type { LegalBlock, LegalDocument } from "./legal-content";
import type { LegalPathByLocale } from "./legal-head";

function Block({ block }: { block: LegalBlock }) {
  switch (block.kind) {
    case "paragraph":
      return <p>{block.text}</p>;
    case "list":
      return (
        <ul className="list-disc space-y-2 pl-5 marker:text-muted-foreground">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "definitions":
      return (
        <dl className="space-y-3">
          {block.entries.map((entry) => (
            <div key={entry.term}>
              <dt className="font-medium">{entry.term}</dt>
              <dd className="text-muted-foreground">{entry.description}</dd>
            </div>
          ))}
        </dl>
      );
  }
}

/** Not the heading: the two languages share one set of links this way. */
const sectionId = (index: number) => `section-${index + 1}`;

// Named `doc`, not `document`: a prop called `document` would shadow the DOM
// global inside this component, which is exactly the kind of quiet trap that
// bites whoever adds the first line of browser code here.
export function LegalDocumentPage({
  doc,
  locale,
  pathByLocale,
}: {
  doc: LegalDocument;
  locale: Locale;
  /** This document's URL in each language — the target of the language switch. */
  pathByLocale: LegalPathByLocale;
}) {
  const copy = LEGAL_CHROME_COPY[locale];
  const otherLocale: Locale = locale === "en" ? "vi" : "en";
  // The footer's "checker" link stays inside this app (the free checker); only
  // the header mark goes to the marketing home. Two different destinations, so
  // they no longer share one variable.
  const checkerHref =
    locale === "vi"
      ? FREE_SEO_CHECK_VI_LANDING_PATH
      : FREE_SEO_CHECK_LANDING_PATH;

  return (
    <PublicShell
      locale={locale}
      footerLinks={[{ href: checkerHref, label: copy.checkerLinkLabel }]}
      action={
        <LanguageSwitch
          href={pathByLocale[otherLocale]}
          locale={otherLocale}
          label={copy.languageSwitchLabel}
          ariaLabel={copy.languageSwitchAria}
        />
      }
    >
      <main className="mx-auto w-full max-w-6xl flex-1 gap-12 px-4 py-10 sm:px-6 sm:py-16 lg:grid lg:grid-cols-[15rem_minmax(0,44rem)] lg:justify-center">
        <nav
          aria-label={copy.contentsLabel}
          className="sticky top-24 hidden self-start text-[13px] lg:block"
        >
          <p className="font-medium">{copy.contentsLabel}</p>
          <ol className="mt-3 space-y-2 border-l border-border">
            {doc.sections.map((section, index) => (
              <li key={section.heading}>
                <a
                  href={`#${sectionId(index)}`}
                  className={cn(
                    "-ml-px block border-l border-transparent pl-3.5 leading-snug text-muted-foreground transition-colors hover:border-foreground hover:text-foreground",
                    focusRing,
                  )}
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {doc.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-pretty text-muted-foreground">
            {doc.summary}
          </p>
          <p className="mt-3 text-[13px] text-muted-foreground tabular-nums">
            {copy.lastUpdatedLabel} {LEGAL_LAST_UPDATED}
          </p>

          <div className="mt-8 divide-y divide-border border-t border-border">
            {doc.sections.map((section, index) => (
              <section
                key={section.heading}
                id={sectionId(index)}
                className="scroll-mt-14 py-8"
              >
                <h2 className="text-lg font-semibold tracking-tight">
                  {section.heading}
                </h2>
                <div className="mt-3 space-y-3 text-[15px] leading-relaxed">
                  {section.blocks.map((block, blockIndex) => (
                    <Block key={blockIndex} block={block} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </article>
      </main>
    </PublicShell>
  );
}
