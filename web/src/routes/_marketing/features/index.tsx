import { createFileRoute } from "@tanstack/react-router";
import { ClosingCta, PageHero } from "@/components/page-parts";
import { Arrow } from "@/landing/icons";
import { featureGroups } from "@/lib/feature-pages";
import { buildPageSeo } from "@/lib/seo";

const featuresDescription =
  "Everything EchoSEO does and what each part needs: site audits, keyword ideas, backlinks and MCP with no key, Search Console data for free, and optional paid sources.";

export const Route = createFileRoute("/_marketing/features/")({
  head: () =>
    buildPageSeo({
      title: "Features",
      description: featuresDescription,
      path: "/features",
      titleSuffix: "EchoSEO",
    }),
  component: FeaturesIndex,
});

function FeaturesIndex() {
  return (
    <article>
      <PageHero
        title="Every tool, and what it needs to run"
        lead="Most of EchoSEO works the moment you install it. The rest needs a key from a service you choose, and you pay that service directly."
      />
      <div className="pb-20 sm:pb-28">
        {featureGroups.map((group) => (
          <section
            key={group.label}
            className="land-wrap grid gap-x-16 gap-y-6 pt-16 sm:pt-24 lg:grid-cols-[4fr_9fr]"
          >
            <h2 className="land-title">{group.label}</h2>
            <ul>
              {group.rows.map((feature) => (
                <li
                  key={feature.name}
                  className="border-t border-line-strong last:border-b"
                >
                  <a
                    href={feature.href}
                    className="land-focus group grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 rounded-lg py-6"
                  >
                    <span>
                      <span className="block font-display text-2xl leading-snug font-semibold tracking-[-0.015em] transition-colors group-hover:text-brand">
                        {feature.name}
                      </span>
                      <span className="mt-1.5 block max-w-[56ch] text-[17px] leading-relaxed text-ink-2">
                        {feature.summary}
                      </span>
                      <span className="mt-2 block text-[15px] font-medium text-brand">
                        {feature.needs}
                      </span>
                    </span>
                    <Arrow className="mt-1.5 size-5 text-ink-2 transition-transform group-hover:translate-x-1 group-hover:text-brand" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <ClosingCta
        links={[
          { label: "What the optional services cost", href: "/pricing" },
          { label: "Why EchoSEO is open source", href: "/open-source-seo" },
        ]}
      />
    </article>
  );
}
