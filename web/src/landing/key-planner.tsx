import { useState } from "react";
import type { KeyId, LandingCopy } from "./copy";
import { Check } from "./icons";

/** Which features work with which services, starting from none. */
export function KeyPlanner({ copy }: { copy: LandingCopy }) {
  const t = copy.keys;
  const [on, setOn] = useState<ReadonlySet<KeyId>>(new Set());
  const nameOf = (id: KeyId) => t.keys.find((key) => key.id === id)?.name ?? id;
  const works = (needs: KeyId[]) =>
    needs.length === 0 || needs.some((id) => on.has(id));
  const ready = t.features.filter((f) => works(f.needs)).length;

  const toggle = (id: KeyId) =>
    setOn((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section id="keys" className="land-section">
      <div className="land-wrap">
        <h2 className="land-title max-w-[20ch]">{t.title}</h2>
        <p className="land-lead">{t.lead}</p>
        <div className="mt-10 grid gap-x-12 gap-y-6 lg:grid-cols-[5fr_7fr] lg:grid-rows-[auto_1fr]">
          <div className="sticky top-16 z-10 -mx-5 bg-paper px-5 py-4 sm:mx-0 sm:px-0 lg:static lg:col-start-2 lg:row-start-1 lg:py-0">
            <p
              aria-live="polite"
              className="font-display text-2xl font-semibold tabular-nums"
            >
              {t.ready(ready, t.features.length)}
            </p>
            <div
              aria-hidden="true"
              className="mt-4 h-2 overflow-hidden rounded-full bg-ink/10"
            >
              <div
                className="h-full origin-left rounded-full bg-brand transition-transform duration-500 ease-out motion-reduce:transition-none"
                style={{ transform: `scaleX(${ready / t.features.length})` }}
              />
            </div>
          </div>
          <ul className="self-start lg:col-start-1 lg:row-span-2 lg:row-start-1">
            {t.keys.map((key) => {
              const active = on.has(key.id);
              return (
                <li key={key.id} className="border-t border-line last:border-b">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => toggle(key.id)}
                    className="land-focus group flex w-full cursor-pointer items-center gap-4 rounded-lg py-4 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-medium">
                        {key.name}
                      </span>
                      <span className="block text-sm text-ink-2">
                        {key.price}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${active ? "bg-brand" : "bg-ink/20 group-hover:bg-ink/30"}`}
                    >
                      <span
                        className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${active ? "translate-x-5" : ""}`}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <ul className="grid gap-2.5 self-start sm:grid-cols-2 lg:col-start-2 xl:grid-cols-3">
            {t.features.map((feature) => {
              const ok = works(feature.needs);
              return (
                <li
                  key={feature.name}
                  className={`flex min-h-[4.75rem] flex-col justify-center rounded-xl px-4 py-3 transition-[background-color,box-shadow] duration-300 ${ok ? "bg-white shadow-card" : "shadow-[inset_0_0_0_1px_var(--color-line)]"}`}
                >
                  <span
                    className={`flex items-center gap-2 font-medium transition-colors ${ok ? "text-ink" : "text-ink-2"}`}
                  >
                    {ok ? (
                      <Check className="land-pop shrink-0 text-brand" />
                    ) : null}
                    {feature.name}
                  </span>
                  {ok ? null : (
                    <span className="mt-0.5 text-[13px] text-ink-2">
                      {t.needs} {feature.needs.map(nameOf).join(` ${t.or} `)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
