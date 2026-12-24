import { useEffect, useState } from "react";
import type { LandingCopy } from "./copy";
import { Back, Check, Cross } from "./icons";
import { useReducedMotion } from "./hooks";

const STEP_MS = 520;

const TONE = {
  open: "bg-sunken text-ink-2",
  fixed: "bg-brand/12 text-brand",
  still: "bg-amber/25 text-amber-ink",
  back: "bg-bad/12 text-bad",
} as const;

/** Five claims of "fixed", and what a second scan says about each. */
export function AuditRecheck({ copy }: { copy: LandingCopy }) {
  const t = copy.audit;
  const reduced = useReducedMotion();
  /** How many issues the second scan has read. Null before it starts. */
  const [read, setRead] = useState<number | null>(null);
  const total = t.issues.length;
  const done = read === total;

  useEffect(() => {
    if (read === null || read >= total) return;
    const timer = window.setTimeout(
      () => setRead(read + 1),
      reduced ? 0 : STEP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [read, total, reduced]);

  return (
    <section className="land-section border-t border-line bg-white">
      <div className="land-wrap grid gap-x-16 gap-y-10 lg:grid-cols-[5fr_6fr] lg:items-center">
        <div>
          <h2 className="land-title">{t.title}</h2>
          <p className="land-lead">{t.lead}</p>
          <dl className="mt-8 grid gap-6">
            {t.points.map((point) => (
              <div key={point.title}>
                <dt className="font-semibold">{point.title}</dt>
                <dd className="mt-1 max-w-[48ch] text-ink-2">{point.text}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-2xl bg-paper p-5 shadow-card sm:p-7">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="font-medium">
              {read === null ? t.before : done ? t.summary : t.running}
            </p>
            <button
              type="button"
              disabled={read !== null && !done}
              onClick={() => setRead(done ? null : 0)}
              className={`land-btn ${done ? "land-btn-line" : "land-btn-brand"}`}
            >
              {done ? <Back /> : null}
              {done ? t.again : t.run}
            </button>
          </div>
          <ul className="mt-5 grid gap-2.5">
            {t.issues.map((issue, index) => {
              const checked = read !== null && index < read;
              const reading = read === index;
              const state = checked ? issue.after : "open";
              return (
                <li
                  key={issue.title}
                  className="relative flex min-h-16 items-center gap-3.5 overflow-hidden rounded-xl bg-white px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]"
                >
                  {reading ? (
                    <span
                      aria-hidden="true"
                      className="land-scan absolute inset-y-0 left-0 w-1/3"
                    />
                  ) : null}
                  <span
                    key={state}
                    className={`grid size-7 shrink-0 place-items-center rounded-full ${checked ? "land-pop" : ""} ${TONE[state]}`}
                  >
                    {state === "still" ? (
                      <Cross />
                    ) : state === "back" ? (
                      <Back />
                    ) : (
                      <Check />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {issue.title}
                    </span>
                    <span className="block truncate text-sm text-ink-2">
                      {issue.where}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-2 py-1 text-[13px] font-medium transition-colors duration-300 ${TONE[state]}`}
                  >
                    {t.states[state]}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm text-ink-2">{copy.sample}</p>
        </div>
      </div>
    </section>
  );
}
