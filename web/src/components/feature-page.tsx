import {
  ClosingCta,
  PageHero,
  Questions,
  Screenshot,
} from "@/components/page-parts";
import type { FeaturePage } from "@/lib/feature-pages";

export function FeaturePageTemplate({ page }: { page: FeaturePage }) {
  return (
    <article>
      <PageHero
        title={page.title}
        lead={page.description}
        parent={{ label: "All features", href: "/features" }}
      >
        {page.image ? (
          <Screenshot src={page.image.src} alt={page.image.alt} />
        ) : null}
      </PageHero>

      <section className="land-section">
        <div className="land-wrap">
          <h2 className="land-title max-w-[18ch]">What you do with it</h2>
          <dl className="mt-10">
            {page.workflows.map((workflow) => (
              <div
                key={workflow.title}
                className="grid gap-x-16 gap-y-2 border-t border-line py-7 last:border-b md:grid-cols-[5fr_7fr]"
              >
                <dt className="font-display text-2xl leading-snug font-semibold tracking-[-0.015em] text-balance">
                  {workflow.title}
                </dt>
                <dd className="max-w-[62ch] text-[17px] leading-relaxed text-ink-2">
                  {workflow.description}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="land-section bg-sunken">
        <div className="land-wrap">
          <h2 className="land-title max-w-[18ch]">Where the data comes from</h2>
          <dl className="mt-10">
            {page.sources.map((source) => (
              <div
                key={source.name}
                className="grid gap-x-16 gap-y-2 border-t border-line-strong py-6 last:border-b md:grid-cols-[5fr_7fr]"
              >
                <dt>
                  <span className="block text-xl font-semibold">
                    {source.name}
                  </span>
                  <span className="mt-0.5 block text-brand">
                    {source.price}
                  </span>
                </dt>
                <dd className="max-w-[62ch] text-[17px] leading-relaxed text-ink-2">
                  {source.gives}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-14 grid gap-x-16 gap-y-5 md:grid-cols-[5fr_7fr]">
            <h3 className="font-display text-2xl font-semibold">
              Know the limits
            </h3>
            <ul className="grid max-w-[62ch] gap-3.5 text-[17px] leading-relaxed">
              {page.limits.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Questions items={page.faqs} />
      <ClosingCta links={page.related} />
    </article>
  );
}
