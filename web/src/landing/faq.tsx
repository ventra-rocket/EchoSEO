import type { LandingCopy } from "./copy";
import { Plus } from "./icons";

export function Faq({ copy }: { copy: LandingCopy }) {
  const t = copy.faq;
  return (
    <section id="faq" className="land-section">
      <div className="land-wrap grid gap-x-16 gap-y-8 lg:grid-cols-[5fr_7fr]">
        <h2 className="land-title">{t.title}</h2>
        <div>
          {t.items.map((item) => (
            <details
              key={item.q}
              name="faq"
              className="land-details group border-t border-line last:border-b"
            >
              <summary className="land-focus flex cursor-pointer list-none items-center justify-between gap-6 rounded-lg py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus className="size-5 shrink-0 text-ink-2 transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="max-w-[62ch] pb-6 text-ink-2">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
