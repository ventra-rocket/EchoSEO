import { createFileRoute } from "@tanstack/react-router";
import {
  ClosingCta,
  PageHero,
  Questions,
  type Question,
} from "@/components/page-parts";
import { Check } from "@/landing/icons";
import { LINKS } from "@/landing/links";
import { buildPageSeo } from "@/lib/seo";

/**
 * EchoSEO is self-hosted and sells nothing, so this page lists what other
 * services charge. Every price comes from the repository's docs
 * (AI_VISIBILITY.md, SELF_HOSTING_DOCKER.md, SELF_HOSTING_CLOUDFLARE.md) and
 * carries the month it was read. Change the docs and this page together.
 */
export const Route = createFileRoute("/_marketing/pricing")({
  head: () =>
    buildPageSeo({
      title: "Pricing",
      description:
        "EchoSEO costs nothing. It is open source and you run it yourself. See which optional data services it can use and what each one charges you directly.",
      path: "/pricing",
      titleSuffix: "EchoSEO",
    }),
  component: Pricing,
});

const NO_KEY = [
  "Site audit and re-scan",
  "Keyword ideas",
  "Linking domains and link gap",
  "Domain comparison",
  "Saved keywords and tags",
  "MCP server for AI agents",
];

const SERVICES = [
  {
    name: "Google Search Console",
    href: LINKS.searchConsole,
    adds: "Search performance, traffic drops, page briefs, before and after a change",
    price: "Free",
    note: "You create a Google OAuth client once. It takes about 10 minutes.",
  },
  {
    name: "Google PageSpeed Insights",
    href: LINKS.docker,
    adds: "Lighthouse scores in site audits",
    price: "Free",
    note: "Google gives out the key at no charge.",
  },
  {
    name: "cloro.dev",
    href: "https://cloro.dev/pricing",
    adds: "Rank tracking down to position 30, and answers from ChatGPT, Gemini, Google AI Overview and AI Mode",
    price: "Free plan, then paid",
    note: "The free plan had 500 credits a month in December 2026. One AI question costs 4 or 5 credits per engine.",
  },
  {
    name: "Bright Data",
    href: "https://brightdata.com/pricing/serp",
    adds: "The Google Maps rank grid",
    price: "5,000 requests a month free",
    note: "Then $1.50 per 1,000 in December 2026. A 5 by 5 grid with 4 keywords makes 100 requests. It does not stop by itself when the free ones run out.",
  },
  {
    name: "OpenRouter",
    href: "https://openrouter.ai/settings/keys",
    adds: "Answers from ChatGPT, Claude, Gemini and Perplexity, and AI explanations in the app",
    price: "About $0.01 to $0.03 an answer",
    note: "Estimated from December 2026 prices. There is no subscription.",
  },
  {
    name: "DataForSEO",
    href: "https://dataforseo.com",
    adds: "Search volume, backlink URLs, competitor keywords and Brand Lookup. It can also run rank tracking, the Maps grid and AI answers",
    price: "Pay as you go",
    note: "DataForSEO sets the price of each request. Skip it if you do not need these features.",
  },
];

const FAQS: Question[] = [
  {
    question: "Is there a paid plan or a hosted version?",
    answer:
      "Not right now. There is nothing to buy and no account to create. You install EchoSEO on your own machine or your own Cloudflare account.",
  },
  {
    question: "Can EchoSEO spend my money without asking?",
    answer:
      "Keys are off until you add them. Rank checks and AI checks show what they will cost before you run one, and their schedules start switched off. Once you turn a schedule on, it uses your key without asking again.",
  },
  {
    question: "What does hosting cost?",
    answer: (
      <>
        On your own computer, nothing. For a team you can put it on your own
        Cloudflare account, which Cloudflare bills. Audits need more compute
        than the free Workers plan allows, so plan for the paid one. The{" "}
        <a
          href={LINKS.cloudflare}
          className="land-focus rounded font-medium text-brand underline underline-offset-4"
        >
          Cloudflare guide
        </a>{" "}
        has the details.
      </>
    ),
  },
  {
    question: "Which key should I add first?",
    answer:
      "Search Console. It is free, and it unlocks the parts that tell you which pages lost traffic and whether a fix worked. Add a paid service later, when you miss something.",
  },
  {
    question: "Is it really open source?",
    answer: (
      <>
        Yes, under the{" "}
        <a
          href={LINKS.license}
          className="land-focus rounded font-medium text-brand underline underline-offset-4"
        >
          MIT license
        </a>
        . EchoSEO is built on{" "}
        <a
          href={LINKS.upstream}
          className="land-focus rounded font-medium text-brand underline underline-offset-4"
        >
          open-seo
        </a>
        , another MIT project.
      </>
    ),
  },
];

function Pricing() {
  return (
    <article>
      <PageHero
        title="EchoSEO costs nothing"
        lead="It is open source and you run it yourself. Some features use outside services. You pick them, you hold the keys, and they bill you directly. EchoSEO takes no cut."
      />

      <section className="land-section">
        <div className="land-wrap grid gap-x-16 gap-y-8 lg:grid-cols-[5fr_7fr]">
          <div>
            <h2 className="land-title">Works with no key at all</h2>
            <p className="land-lead text-ink-2">
              Install EchoSEO and use these right away.
            </p>
          </div>
          <ul className="grid gap-x-10 self-end sm:grid-cols-2">
            {NO_KEY.map((item) => (
              <li
                key={item}
                className="flex min-h-14 items-center gap-3 border-t border-line-strong text-lg font-medium"
              >
                <Check className="shrink-0 text-brand" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="land-section bg-sunken">
        <div className="land-wrap">
          <h2 className="land-title max-w-[20ch]">
            What the optional services charge
          </h2>
          <p className="land-lead text-ink-2">
            Prices change. Check the service's own page before you rely on one.
          </p>
          <table className="mt-10 block w-full text-left md:table">
            <thead className="sr-only md:not-sr-only md:table-header-group">
              <tr className="text-[15px] text-ink-2 md:table-row">
                <th scope="col" className="w-[23%] pb-3 font-medium">
                  Service
                </th>
                <th scope="col" className="w-[37%] pb-3 font-medium">
                  What it adds
                </th>
                <th scope="col" className="pb-3 font-medium">
                  What it charges you
                </th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {SERVICES.map((service) => (
                <tr
                  key={service.name}
                  className="grid gap-2 border-t border-line-strong py-6 last:border-b md:table-row md:py-0"
                >
                  <th
                    scope="row"
                    className="align-top text-lg font-semibold md:pt-3.5 md:pr-8"
                  >
                    <a
                      href={service.href}
                      className="land-focus inline-flex min-h-11 items-center rounded underline decoration-line-strong underline-offset-4 transition-colors hover:text-brand hover:decoration-current"
                    >
                      {service.name}
                    </a>
                  </th>
                  <td className="align-top leading-relaxed text-ink-2 md:py-6 md:pr-10">
                    {service.adds}
                  </td>
                  <td className="align-top leading-relaxed md:py-6">
                    <span className="block text-lg font-semibold">
                      {service.price}
                    </span>
                    <span className="mt-1 block text-ink-2">
                      {service.note}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Questions items={FAQS} />
      <ClosingCta
        links={[
          { label: "All features", href: "/features" },
          { label: "Which key asks which AI engine", href: LINKS.aiVisibility },
        ]}
      />
    </article>
  );
}
