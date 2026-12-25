import { useRef, useState, type KeyboardEvent } from "react";
import type { LandingCopy } from "./copy";
import { EchoField, echoOnPress, type EchoFieldHandle } from "./echo-field";
import { useInView, useReducedMotion } from "./hooks";
import { Arrow, Github } from "./icons";
import { LINKS, type Locale } from "./links";
import { StoryWindow } from "./story-window";

/**
 * The headline is the control: each sentence opens its step in the window, and
 * an echo runs out from it. It plays by itself until someone takes over.
 */
export function Hero({ copy, locale }: { copy: LandingCopy; locale: Locale }) {
  const t = copy.hero;
  const field = useRef<EchoFieldHandle>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const reduced = useReducedMotion();
  const inView = useInView(windowRef);
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const [held, setHeld] = useState(false);
  const playing = auto && !reduced;

  const show = (next: number, byHand: boolean) => {
    if (byHand) setAuto(false);
    setStep(next);
    const box = tabs.current[next]?.getBoundingClientRect();
    if (box) field.current?.emit(box.left, box.top + box.height / 2, 0.9);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
      event.key
    ];
    if (!move) return;
    event.preventDefault();
    const next = (step + move + t.steps.length) % t.steps.length;
    show(next, true);
    tabs.current[next]?.focus();
  };

  return (
    <section
      className="relative isolate overflow-hidden bg-deep text-white"
      onPointerDown={(event) => echoOnPress(field.current)(event)}
    >
      <EchoField ref={field} ambient className="-z-10" />
      <div className="mx-auto max-w-[78rem] px-5 pt-10 sm:px-8 sm:pt-16">
        <div className="grid gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-end">
          <h1 className="font-display text-[clamp(2.35rem,5.9vw,5rem)] leading-[1.1] font-semibold tracking-[-0.018em] [word-spacing:0.05em]">
            <span
              role="tablist"
              aria-label={t.stepsLabel}
              aria-orientation="vertical"
              onKeyDown={onKeyDown}
              className="block"
            >
              {t.steps.map((sentence, index) => {
                const active = index === step;
                return (
                  <span
                    key={sentence}
                    className="land-rise block"
                    style={{ animationDelay: `${index * 90}ms` }}
                  >
                    <button
                      ref={(node) => {
                        tabs.current[index] = node;
                      }}
                      type="button"
                      role="tab"
                      id={`story-tab-${index}`}
                      aria-selected={active}
                      aria-controls="story-panel"
                      tabIndex={active ? 0 : -1}
                      onClick={() => show(index, true)}
                      className={`land-focus-light relative cursor-pointer rounded-lg pb-[0.12em] text-left transition-colors duration-300 ${active ? "text-white" : "text-mint-dim hover:text-white"}`}
                    >
                      {sentence}
                      {active ? (
                        <span
                          key={`${step}-${playing}`}
                          aria-hidden="true"
                          className={`absolute inset-x-0 bottom-0 h-[3px] origin-left rounded-full bg-amber ${playing ? "land-progress" : ""}`}
                          style={{
                            animationPlayState:
                              held || !inView ? "paused" : "running",
                          }}
                          onAnimationEnd={() =>
                            show((step + 1) % t.steps.length, false)
                          }
                        />
                      ) : null}
                    </button>
                  </span>
                );
              })}
            </span>
          </h1>
          <div className="land-rise" style={{ animationDelay: "300ms" }}>
            <p className="text-[17px] leading-relaxed text-pretty text-white/80">
              {t.lead}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href="#install" className="land-btn land-btn-mint">
                {t.install}
                <Arrow className="transition-transform group-hover:translate-x-0.5" />
              </a>
              <a href={LINKS.repo} className="land-btn land-btn-ghost">
                <Github />
                {t.source}
              </a>
            </div>
          </div>
        </div>
        <div
          ref={windowRef}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
          onInputCapture={() => setAuto(false)}
          className="land-window mt-9 -mb-6 sm:mt-12"
        >
          <StoryWindow
            copy={copy}
            locale={locale}
            step={step}
            playing={playing}
            onTogglePlay={() => setAuto((on) => !on)}
          />
        </div>
      </div>
      <div className="h-16 sm:h-24" />
    </section>
  );
}
