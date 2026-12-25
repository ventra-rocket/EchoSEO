import {
  LEGAL_LAST_UPDATED,
  LEGAL_PRIVACY_PATH_BY_LOCALE,
  LEGAL_TERMS_PATH_BY_LOCALE,
} from "../../../src/shared/legal";
import {
  PRIVACY_DOCUMENT,
  TERMS_DOCUMENT,
  type LegalBlock,
} from "../../../src/client/features/legal/legal-content";
import {
  PRIVACY_DOCUMENT_VI,
  TERMS_DOCUMENT_VI,
} from "../../../src/client/features/legal/legal-content-vi";
import { PageHero } from "@/components/page-parts";
import type { Locale } from "@/landing/links";
import { buildPageSeo } from "@/lib/seo";

/**
 * The hosted app's legal text, imported from the app so there is one copy. The
 * app is paused, but people who signed up still need to be able to read it.
 */
const DOCUMENTS = {
  privacy: {
    paths: LEGAL_PRIVACY_PATH_BY_LOCALE,
    text: { en: PRIVACY_DOCUMENT, vi: PRIVACY_DOCUMENT_VI },
  },
  terms: {
    paths: LEGAL_TERMS_PATH_BY_LOCALE,
    text: { en: TERMS_DOCUMENT, vi: TERMS_DOCUMENT_VI },
  },
} as const;

type LegalKind = keyof typeof DOCUMENTS;

const COPY = {
  en: {
    updated: "Last updated",
    contents: "On this page",
    otherLanguage: "Đọc bằng tiếng Việt",
  },
  vi: {
    updated: "Cập nhật lần cuối",
    contents: "Trong trang này",
    otherLanguage: "Read in English",
  },
} as const;

export function legalSeo(kind: LegalKind, locale: Locale) {
  const { paths, text } = DOCUMENTS[kind];
  return buildPageSeo({
    title: text[locale].title,
    description: text[locale].summary,
    path: paths[locale],
    titleSuffix: "EchoSEO",
    ogLocale: locale === "vi" ? "vi_VN" : "en_US",
    alternates: [
      { hreflang: "en", path: paths.en },
      { hreflang: "vi", path: paths.vi },
      { hreflang: "x-default", path: paths.en },
    ],
  });
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.kind) {
    case "paragraph":
      return <p>{block.text}</p>;
    case "list":
      return (
        <ul className="list-disc space-y-2 pl-5 marker:text-ink-2">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "definitions":
      return (
        <dl className="space-y-4">
          {block.entries.map((entry) => (
            <div key={entry.term}>
              <dt className="font-semibold">{entry.term}</dt>
              <dd className="text-ink-2">{entry.description}</dd>
            </div>
          ))}
        </dl>
      );
  }
}

/** Not the heading: both languages then share one set of links. */
const sectionId = (index: number) => `section-${index + 1}`;

export function LegalPage({
  kind,
  locale,
}: {
  kind: LegalKind;
  locale: Locale;
}) {
  const { paths, text } = DOCUMENTS[kind];
  const doc = text[locale];
  const copy = COPY[locale];
  const other: Locale = locale === "en" ? "vi" : "en";
  return (
    <article>
      <PageHero
        title={doc.title}
        lead={doc.summary}
        actions={
          <p className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[15px] text-white/75">
            <span>
              {copy.updated}{" "}
              <time dateTime={LEGAL_LAST_UPDATED}>{LEGAL_LAST_UPDATED}</time>
            </span>
            <a
              href={paths[other]}
              hrefLang={other}
              lang={other}
              className="land-focus-light inline-flex min-h-11 items-center rounded underline underline-offset-4 hover:text-mint"
            >
              {copy.otherLanguage}
            </a>
          </p>
        }
      />
      <div className="land-wrap grid gap-x-16 py-10 sm:py-16 lg:grid-cols-[16rem_minmax(0,44rem)]">
        <nav
          aria-label={copy.contents}
          className="sticky top-24 hidden max-h-[calc(100vh-7rem)] self-start overflow-y-auto text-[15px] lg:block"
        >
          <p className="font-semibold">{copy.contents}</p>
          <ol className="mt-3">
            {doc.sections.map((section, index) => (
              <li key={section.heading}>
                <a
                  href={`#${sectionId(index)}`}
                  className="land-focus block rounded py-1.5 leading-snug text-ink-2 hover:text-brand"
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="min-w-0 divide-y divide-line">
          {doc.sections.map((section, index) => (
            <section
              key={section.heading}
              id={sectionId(index)}
              className="scroll-mt-20 py-8 first:pt-0"
            >
              <h2 className="font-display text-2xl font-semibold">
                {section.heading}
              </h2>
              <div className="mt-4 space-y-4 leading-relaxed">
                {section.blocks.map((block, blockIndex) => (
                  <Block key={blockIndex} block={block} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
