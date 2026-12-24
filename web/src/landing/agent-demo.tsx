import { useEffect, useRef, useState } from "react";
import type { LandingCopy } from "./copy";
import { EchoField, type EchoFieldHandle } from "./echo-field";
import { useInView, useReducedMotion } from "./hooks";
import { Arrow, Check } from "./icons";

const FIRST_MS = 450;
const LINE_MS = 750;

/** A short exchange with an agent, line by line, using EchoSEO's real tools. */
export function AgentDemo({ copy }: { copy: LandingCopy }) {
  const t = copy.agent;
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<EchoFieldHandle>(null);
  const seen = useInView(panel, { once: true, margin: "-20% 0px" });
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(0);
  const run = t.runs[index];
  /** The tool calls, then what they found, then the answer. */
  const total = run.calls.length + 2;
  const visible = reduced ? total : shown;

  useEffect(() => {
    if (!seen || reduced || shown >= total) return;
    const timer = window.setTimeout(
      () => setShown(shown + 1),
      shown === 0 ? FIRST_MS : LINE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [seen, reduced, shown, total]);

  const ask = (next: number) => {
    setIndex(next);
    setShown(0);
    // On a phone the answer sits below the questions.
    panel.current?.scrollIntoView({ block: "nearest" });
    const box = panel.current?.getBoundingClientRect();
    if (box) field.current?.emit(box.left, box.top + 60, 1);
  };

  return (
    <section
      id="agent"
      className="relative isolate overflow-hidden bg-deep text-white"
    >
      <EchoField ref={field} className="-z-10" />
      <div className="land-wrap grid gap-x-14 gap-y-10 py-20 sm:py-28 lg:grid-cols-[5fr_7fr]">
        <div className="flex flex-col">
          <h2 className="land-title">{t.title}</h2>
          <p className="land-lead text-white/80">{t.lead}</p>
          <div
            role="group"
            aria-label={t.choose}
            className="mt-8 grid justify-items-start gap-2.5"
          >
            {t.runs.map((entry, i) => (
              <button
                key={entry.ask}
                type="button"
                aria-pressed={i === index}
                onClick={() => ask(i)}
                className={`land-focus-light group flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-4 py-2.5 text-left font-medium transition-colors ${i === index ? "bg-mint text-deep" : "bg-white/8 text-white hover:bg-white/14"}`}
              >
                {entry.ask}
                <Arrow className="shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
          <p className="mt-8 text-[15px] text-white/75 lg:mt-auto lg:pt-10">
            {t.clients}.{" "}
            <a
              href="/docs/mcp"
              className="land-focus-light rounded font-medium text-mint underline-offset-4 hover:underline"
            >
              {t.docs}
            </a>
          </p>
        </div>

        <div
          ref={panel}
          aria-live="polite"
          className="flex min-h-[30rem] flex-col rounded-2xl bg-deep-2 p-5 shadow-[0_0_0_1px_rgb(255_255_255/0.1)] sm:p-7"
        >
          <div key={index} className="grid gap-5">
            <p className="land-item ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-ink">
              {run.ask}
            </p>
            <ul className="grid gap-2 font-mono text-[13px]">
              {run.calls.map((call, i) => {
                if (i > visible) return null;
                const done = i < visible;
                return (
                  <li
                    key={call.tool}
                    className="land-item flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white/6 px-3.5 py-2.5"
                  >
                    <span
                      className={`grid size-5 place-items-center rounded-full ${done ? "bg-mint text-deep" : "land-pulse bg-white/20"}`}
                    >
                      {done ? <Check width={12} height={12} /> : null}
                    </span>
                    <span className="text-mint">{call.tool}</span>
                    {done ? (
                      <span className="land-item font-sans text-sm text-white/75">
                        {call.result}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {visible > run.calls.length ? (
              <dl className="land-item border-l-0">
                {run.rows.map(([name, value]) => (
                  <div
                    key={name}
                    className="flex flex-wrap justify-between gap-x-6 border-t border-white/12 py-2.5"
                  >
                    <dt className="font-medium">{name}</dt>
                    <dd className="text-white/75">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {visible > run.calls.length + 1 ? (
              <p className="land-item text-lg leading-relaxed text-pretty">
                {run.answer}
              </p>
            ) : null}
          </div>
          <p className="mt-auto flex flex-wrap justify-between gap-x-4 gap-y-1 pt-8 text-sm text-white/65">
            <span>{t.readOnly}</span>
            <span>{copy.sample}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
