import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/client/ui/lib/utils";
import {
  MOTION,
  OdometerLeave,
  odometerFrames,
  odometerPlan,
  prefersReducedMotion,
  type OdometerSlot,
} from "@/client/ui/lib/motion";

export interface AnimatedNumberProps {
  value: number;
  /** Intl.NumberFormat options (currency, percent, decimals, signDisplay), or your own formatter. Default: grouped integers. */
  format?: Intl.NumberFormatOptions | ((n: number) => string);
  locale?: string;
  /** Text before / after the number (not animated), e.g. "$" or " runs". */
  prefix?: string;
  suffix?: string;
  className?: string;
}

/** The text a value shows: Intl options, or a function. */
export function formatValue(
  n: number,
  format: AnimatedNumberProps["format"],
  locale?: string,
): string {
  if (typeof format === "function") return format(n);
  return new Intl.NumberFormat(locale, format).format(n);
}

export interface NumberSlot {
  /** Stable key: the place counted from the right, so a new leading digit does not reshuffle the others. */
  key: string;
  /** A digit 0 to 9, or null for a fixed character (separator, sign, symbol). */
  digit: number | null;
  char: string;
}

/** The characters of a formatted number: digits roll, everything else stays put. */
export function numberSlots(text: string): NumberSlot[] {
  const chars = Array.from(text);
  return chars.map((char, i) => {
    const fromRight = chars.length - 1 - i;
    const digit = /^[0-9]$/.test(char) ? Number(char) : null;
    return { key: `${digit === null ? "c" : "d"}${fromRight}`, digit, char };
  });
}

/** Whether this browser has the Web Animations API (false on the server). */
const canAnimate = () =>
  typeof document !== "undefined" &&
  typeof document.documentElement.animate === "function";

/**
 * One place of the number, as an odometer wheel: the digits on the way (path) stand in a column that slides, clipped to
 * one line. Up shows the new digit coming from below, down from above; it starts `delay` after the change so a carry
 * travels from the right. The resting digit holds the width; a short blur (2px) marks the turn.
 */
function Wheel({ slot, turn }: { slot: OdometerSlot; turn: number }) {
  const col = useRef<HTMLSpanElement>(null);
  const n = slot.path.length;
  const digits = slot.dir === 1 ? slot.path : [...slot.path].reverse();

  // A real change only: the first render and an identical digit play nothing (turn 0, or a path of one).
  // Set during render, so the roll is on before the first paint of the new turn.
  const [rolling, setRolling] = useState(
    () => turn > 0 && n > 1 && !prefersReducedMotion() && canAnimate(),
  );
  const [seenTurn, setSeenTurn] = useState(turn);
  if (seenTurn !== turn) {
    setSeenTurn(turn);
    setRolling(turn > 0 && n > 1 && !prefersReducedMotion() && canAnimate());
  }

  useLayoutEffect(() => {
    const el = col.current;
    if (!rolling || !el) return;
    let alive = true;
    const a = el.animate(odometerFrames(n, slot.dir), {
      duration: MOTION.travel,
      delay: slot.delay,
      easing: "linear",
      fill: "both",
    });
    const settle = () => {
      if (alive) setRolling(false);
    };
    a.onfinish = settle;
    a.finished?.catch(() => {});
    const mq =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    const onReduce = () => {
      if (!mq?.matches) return;
      a.onfinish = null;
      a.cancel();
      settle();
    };
    if (typeof mq?.addEventListener === "function")
      mq.addEventListener("change", onReduce);
    return () => {
      alive = false;
      a.onfinish = null;
      a.cancel();
      if (typeof mq?.removeEventListener === "function")
        mq.removeEventListener("change", onReduce);
    };
  }, [rolling, turn]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <span className="relative inline-block h-[1.15em] shrink-0 overflow-hidden align-bottom leading-[1.15] tabular-nums">
      <span className={rolling ? "invisible" : undefined}>{slot.char}</span>
      {rolling && (
        <span
          ref={col}
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-col text-center select-none will-change-transform"
          aria-hidden="true"
        >
          {digits.map((d, i) => (
            <span key={i} className="block h-[1.15em] leading-[1.15]">
              {d}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/**
 * A number whose changed digits roll to the new value like an odometer, for live metrics: counts, money, rates. Only
 * digits that change turn, upward when the value rose and downward when it fell, through the digits between (9 to 0
 * going up turns forward); the carry travels from the right, 40ms a place, 240ms at most. A new leading digit rolls in
 * from 0; a lost one rolls out on the carry and its width closes after. Nothing plays on first render, on an identical value or with reduced motion. Screen readers get the final
 * text, never the roll.
 */
export function AnimatedNumber({
  value,
  format,
  locale,
  prefix,
  suffix,
  className,
}: AnimatedNumberProps) {
  const text = formatValue(value, format, locale);
  // The plan for this text, made once per change: which way, and how each place gets there. Held across re-renders.
  const [last, setLast] = useState(() => ({
    value,
    text,
    turn: 0,
    slots: odometerPlan(text, text, 1),
  }));
  let plan = last;
  if (last.text !== text) {
    const dir = value >= last.value ? 1 : -1;
    plan = {
      value,
      text,
      turn: last.turn + 1,
      slots: odometerPlan(last.text, text, dir),
    };
    setLast(plan);
  } else if (!Object.is(last.value, value)) {
    plan = { ...last, value };
    setLast(plan);
  }
  const { slots, turn } = plan;
  const instant = prefersReducedMotion() || !canAnimate();
  return (
    <span className={cn("inline-flex items-baseline tabular-nums", className)}>
      <span className="sr-only">{`${prefix ?? ""}${text}${suffix ?? ""}`}</span>
      <span
        aria-hidden="true"
        className="inline-flex items-baseline whitespace-pre leading-[1.15] tabular-nums"
      >
        {prefix}
        {slots.map((s) =>
          s.leave ? (
            instant ? null : (
              <OdometerLeave
                key={s.key}
                slot={s}
                turn={turn}
                className="leading-[1.15]"
              />
            )
          ) : s.digit ? (
            <Wheel key={s.key} slot={s} turn={s.path.length > 1 ? turn : 0} />
          ) : (
            <span key={s.key} className="shrink-0 leading-[1.15]">
              {s.char}
            </span>
          ),
        )}
        {suffix}
      </span>
    </span>
  );
}

export default AnimatedNumber;
