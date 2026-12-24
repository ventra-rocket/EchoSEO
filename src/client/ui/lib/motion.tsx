import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "./utils";
import {
  EASE,
  MOTION,
  SPRING,
  countAt,
  isSettled,
  mergeRows,
  odometerFrames,
  odometerLeaveFrames,
  odometerPlan,
  rippleDelays,
  stepSpring,
  stretchFor,
  type MotionRow,
  type OdometerSlot,
  type SpringConfig,
} from "./motion-utils";

export {
  EASE,
  MOTION,
  RELEASE_WINDOW,
  STRETCH_MAX,
  projectThrow,
  stretchFor,
  SPRING,
  decideRelease,
  isSettled,
  odometerFrames,
  odometerLeaveFrames,
  odometerPlan,
  releaseVelocity,
  rippleDelays,
  rubberBand,
  springEasing,
  stepSpring,
  throwDuration,
} from "./motion-utils";
export type { OdometerSlot, SpringConfig, SpringState } from "./motion-utils";

/**
 * Keyframes and classes for every helper below, hoisted into the head once however many components render it.
 * Moves transform and opacity, except a fold, which animates grid rows (no measuring in JavaScript).
 * Reduced motion removes all of it: states change instantly.
 */
const CSS = `
@keyframes su-m-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes su-m-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-2.5px); } 45% { transform: translateX(2px); } 70% { transform: translateX(-1px); } }
@keyframes su-m-pulse { 0% { transform: scale(0.9); opacity: 0.4; } 55% { transform: scale(1.1); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
@keyframes su-m-pop { from { transform: scale(0.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes su-m-confirm { 0% { transform: scale(0.3); opacity: 0; } 55% { transform: scale(1.2); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
@keyframes su-m-flash { from { background-color: color-mix(in srgb, var(--su-accent, var(--color-primary)) 18%, transparent); } to { background-color: transparent; } }
@keyframes su-m-text { from { transform: translateY(4px); } to { transform: none; } }
@keyframes su-m-row-in { from { grid-template-rows: 0fr; opacity: 0; } to { grid-template-rows: 1fr; opacity: 1; } }
@keyframes su-m-row-slide { from { transform: translateY(-6px); } to { transform: none; } }
@keyframes su-m-arrive { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
.su-m-stroke { stroke-dasharray: 1; stroke-dashoffset: 0; }
[data-su-m="draw"] .su-m-stroke { animation: su-m-draw var(--su-dur, ${MOTION.base}ms) var(--su-ease-out, ${EASE.out}) 60ms backwards; }
[data-su-m="draw"] .su-m-ring, [data-su-m="pop"] { animation: su-m-pop var(--su-dur, ${MOTION.base}ms) ${EASE.spring} backwards; }
[data-su-m="shake"] { animation: su-m-shake var(--su-dur-slow, ${MOTION.slow}ms) var(--su-ease-out, ${EASE.out}) both; }
[data-su-m="shake"] .su-m-stroke { animation: su-m-draw var(--su-dur, ${MOTION.base}ms) var(--su-ease-out, ${EASE.out}) 40ms backwards; }
[data-su-m="pulse"] { animation: su-m-pulse var(--su-dur, ${MOTION.base}ms) var(--su-ease-out, ${EASE.out}) backwards; }
[data-su-m="confirm"] { animation: su-m-confirm var(--su-dur-travel, ${MOTION.travel}ms) var(--su-ease-out, ${EASE.out}) backwards; }
[data-su-m="arrive"] { animation: su-m-arrive var(--su-dur, ${MOTION.base}ms) var(--su-ease-out, ${EASE.out}) backwards; }
.su-m-flash { animation: su-m-flash 600ms ease-out both; border-radius: 4px; }
.su-m-text { animation: su-m-text var(--su-dur, ${MOTION.base}ms) var(--su-ease-out, ${EASE.out}) backwards; }
/* Layered so a layout class on the same element (flex, grid, hidden) still wins over this default. */
@layer components { .su-m-text { display: inline-block; } }
.su-m-fold { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows var(--su-dur-fast, ${MOTION.fast}ms) var(--su-ease-out, ${EASE.out}), opacity var(--su-dur-fast, ${MOTION.fast}ms) var(--su-ease-out, ${EASE.out}); }
.su-m-fold[data-open="true"] { transition: grid-template-rows var(--su-dur-glide, ${MOTION.glide}ms) var(--su-ease-glide, ${EASE.glide}), opacity var(--su-dur, ${MOTION.base}ms) var(--su-ease-out, ${EASE.out}); }
.su-m-fold[data-open="true"] { grid-template-rows: 1fr; opacity: 1; }
.su-m-fold > * { min-height: 0; overflow: hidden; }
.su-m-row { display: grid; grid-template-rows: 1fr; transition: grid-template-rows var(--su-dur-fast, ${MOTION.fast}ms) var(--su-ease-out, ${EASE.out}), opacity var(--su-dur-fast, ${MOTION.fast}ms) var(--su-ease-out, ${EASE.out}); }
.su-m-row > * { min-height: 0; overflow: hidden; }
.su-m-row[data-entering] { animation: su-m-row-in var(--su-dur-glide, ${MOTION.glide}ms) var(--su-ease-glide, ${EASE.glide}) backwards; }
.su-m-row[data-entering] > * { animation: su-m-row-slide var(--su-dur, ${MOTION.base}ms) var(--su-ease-out, ${EASE.out}) backwards; }
.su-m-row[data-exiting] { grid-template-rows: 0fr; opacity: 0; pointer-events: none; }
@media (prefers-reduced-motion: reduce) {
  [data-su-m], [data-su-m] *, .su-m-flash, .su-m-text, .su-m-fold, .su-m-row, .su-m-row > * { animation: none !important; transition: none !important; }
}
`;

/** The shared style. Render it once near the top of any component that uses these helpers. */
export function MotionStyle() {
  return (
    <style href="su-motion" precedence="default">
      {CSS}
    </style>
  );
}

/** True when the reader asked for no motion. False on the server. */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The animation to play for `value`, picked once when it changes: `pick(previous, next)` returns "draw", "shake", "pulse",
 * "pop", "confirm" (rare only: a glyph of 32px or less pops from 0.3 past its size and settles) or nothing. Never on first render. Put the result in `data-su-m` on an element with `key={value}`, so it plays
 * once for that change and a later re-render does not replay it.
 */
export function usePlay<T>(
  value: T,
  pick: (
    prev: T,
    next: T,
  ) => "draw" | "shake" | "pulse" | "pop" | "confirm" | undefined,
): "draw" | "shake" | "pulse" | "pop" | "confirm" | undefined {
  // The previous value lives in state and is adjusted during render, so the pick happens once per change.
  const [state, setState] = useState<{
    value: T;
    play: ReturnType<typeof pick>;
  }>({ value, play: undefined });
  if (state.value !== value) {
    const next = { value, play: pick(state.value, value) };
    setState(next);
    return next.play;
  }
  return state.play;
}

/** How many times `value` has changed since mount (0 on first render). Use as `key` plus a flash class to flash a changed value once. */
export function useChangeCount(value: unknown): number {
  const [state, setState] = useState({ value, n: 0 });
  if (state.value !== value) {
    const next = { value, n: state.n + 1 };
    setState(next);
    return next.n;
  }
  return state.n;
}

/** A value that flashes its background once each time it changes, and stays still on first render. */
export function Flash({
  value,
  children,
  className,
}: {
  value: unknown;
  children: ReactNode;
  className?: string;
}) {
  const n = useChangeCount(value);
  return (
    <span key={n} className={cn(n > 0 && "su-m-flash", className)}>
      {children}
    </span>
  );
}

/** Text that settles into place (a 4px rise, full opacity from the first frame so the word is never blank) each time `value` changes, still on first render. */
export function SwapText({
  value,
  children,
  className,
}: {
  value: unknown;
  children: ReactNode;
  className?: string;
}) {
  const n = useChangeCount(value);
  return (
    <span key={n} className={cn(n > 0 && "su-m-text", className)}>
      {children}
    </span>
  );
}

/**
 * Open and close a region without a layout jump: grid rows 0fr to 1fr, no measuring. On close it stays mounted for the
 * exit, then unmounts. Closed on first render means nothing is mounted; open on first render means no entrance.
 */
export function Fold({
  open,
  children,
  className,
  ms = MOTION.base,
  as: Tag = "div",
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  ms?: number;
  as?: "div" | "span";
}) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  const el = useRef<HTMLElement>(null);
  // Opening mounts it closed; closing drops `shown` at once. Both are adjusted during render, not in an effect.
  if (open && !mounted) setMounted(true);
  if (!open && shown) setShown(false);
  // Then flush the closed style once and open before the browser paints, so the size change starts on the same frame as the click.
  useLayoutEffect(() => {
    if (!open || !mounted || shown) return;
    if (!prefersReducedMotion()) el.current?.getBoundingClientRect();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- must follow the layout read above: opening needs the closed style flushed first
    setShown(true);
  }, [open, mounted, shown]);
  useEffect(() => {
    if (open) return;
    const t = setTimeout(
      () => setMounted(false),
      prefersReducedMotion() ? 0 : ms,
    );
    return () => clearTimeout(t);
  }, [open, ms]);
  if (!mounted) return null;
  return (
    <Tag
      ref={el as never}
      className={cn("su-m-fold", className)}
      data-open={shown || undefined}
    >
      <Tag>{children}</Tag>
    </Tag>
  );
}

export interface MotionListRow<T> extends MotionRow<T> {
  /** Added after the first render: play the entrance. */
  entering: boolean;
}

/**
 * Rows for a list that animates: a row added after first render is `entering`, a row removed stays on screen as
 * `exiting` for `ms` and then drops. Render each with `<RowShell row>`. With reduced motion rows just appear and go.
 */
export function useMotionList<T>(
  items: T[],
  keyOf: (item: T) => string,
  ms: number = MOTION.base,
): MotionListRow<T>[] {
  // The rows of the last commit (with the items as they were then), so a removed row stays on screen with its last
  // content. A ref, not state: items are often rebuilt on every render, and state would re-render forever.
  const kept = useRef<MotionRow<T>[]>(null);
  // Keys present at mount never play an entrance; any other key is entering.
  const [initial] = useState(() => new Set(items.map(keyOf)));
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [, bump] = useState(0);

  const rows = prefersReducedMotion()
    ? items.map((item) => ({ item, key: keyOf(item), exiting: false }))
    : // eslint-disable-next-line react-hooks/refs -- reads the rows of the last commit to keep removed ones on screen; written only in effects
      mergeRows(kept.current ?? [], items, keyOf);

  useEffect(() => {
    kept.current = rows;
    for (const r of rows) {
      if (!r.exiting || timers.current.has(r.key)) continue;
      timers.current.set(
        r.key,
        setTimeout(() => {
          timers.current.delete(r.key);
          kept.current = (kept.current ?? []).filter((k) => k.key !== r.key);
          bump((n) => n + 1);
        }, ms),
      );
    }
  });
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  return rows.map((r) => ({ ...r, entering: !initial.has(r.key) }));
}

/**
 * The wrapper a motion-list row sits in: slides in when `entering`, collapses when `exiting`. Put the row's own padding
 * on its child. `delay` (ms) holds the entrance back, for rows of one batch that rise one after another.
 */
export function RowShell({
  row,
  as: Tag = "li",
  className,
  innerClassName,
  delay,
  children,
  ...rest
}: {
  row: Pick<MotionListRow<unknown>, "entering" | "exiting">;
  as?: "li" | "div";
  className?: string;
  innerClassName?: string;
  delay?: number;
  children: ReactNode;
} & Record<string, unknown>) {
  const wait =
    delay && row.entering ? { animationDelay: `${delay}ms` } : undefined;
  const style =
    wait || rest.style
      ? { ...(rest.style as object | undefined), ...wait }
      : undefined;
  return (
    <Tag
      {...rest}
      style={style}
      className={cn("su-m-row", className)}
      data-entering={row.entering && !row.exiting ? "" : undefined}
      data-exiting={row.exiting ? "" : undefined}
      aria-hidden={row.exiting || undefined}
    >
      <div style={wait}>
        <div className={innerClassName}>{children}</div>
      </div>
    </Tag>
  );
}

/* ── Layout glide and stagger ── */

/**
 * FLIP for a container whose children reorder or reflow (a sorted list, a column of cards, chips that wrap): each
 * child marked `data-su-flip="<key>"` glides from where it was drawn to its new place on the glide spring. Runs after
 * every commit and only moves a child whose layout box changed, so a re-render with the same order plays nothing,
 * and nothing plays on first render. Positions are layout offsets (offsetLeft / offsetTop), so scrolling is not
 * movement. A change in the middle of a glide starts from where the child is drawn, so it turns without a jump.
 * New children (no previous box) are left to their own entrance. Reduced motion: nothing moves.
 */
export function useFlip<T extends HTMLElement>(
  ref: RefObject<T | null>,
  {
    selector = ":scope > [data-su-flip]",
    disabled = false,
  }: { selector?: string; disabled?: boolean } = {},
) {
  const boxes = useRef(new Map<string, { x: number; y: number }>());
  const runs = useRef(new Map<string, Animation>());
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduced = disabled || prefersReducedMotion();
    const next = new Map<string, { x: number; y: number }>();
    for (const el of root.querySelectorAll<HTMLElement>(selector)) {
      const key = el.dataset.suFlip;
      if (!key || el.offsetParent === null) continue;
      const box = { x: el.offsetLeft, y: el.offsetTop };
      next.set(key, box);
      const was = boxes.current.get(key);
      if (
        reduced ||
        typeof el.animate !== "function" ||
        !was ||
        (was.x === box.x && was.y === box.y)
      )
        continue;
      // Where it is drawn right now: its old box plus whatever offset a glide still in flight adds.
      const run = runs.current.get(key);
      let dx = was.x - box.x;
      let dy = was.y - box.y;
      if (run && run.playState === "running") {
        const m = new DOMMatrixReadOnly(
          getComputedStyle(el).transform === "none"
            ? undefined
            : getComputedStyle(el).transform,
        );
        dx += m.m41;
        dy += m.m42;
        run.cancel();
      }
      const a = el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: MOTION.glide, easing: EASE.glide },
      );
      a.finished?.catch(() => {});
      runs.current.set(key, a);
    }
    boxes.current = next;
  });
  useEffect(() => {
    const r = runs.current;
    return () => r.forEach((a) => a.cancel());
  }, []);
}

/**
 * Delays (ms) for `n` items that one cause sets off, in the order the cause reaches them: from the first item, the
 * last, or an index (a ripple outward). 40ms a step, squeezed so the whole spread is 240ms at most.
 * Use with `animationDelay`; only for the change, never on first render.
 */
export const stagger = (n: number, from: "first" | "last" | number = "first") =>
  rippleDelays(from === "first" ? 0 : from === "last" ? n - 1 : from, n);

/** A number that counts to its new value (ease-out, `ms`), instantly with reduced motion and on first render. */
export function TickNumber({
  value,
  format = (n) => String(Math.round(n)),
  ms = MOTION.slow,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  ms?: number;
  className?: string;
}) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (prefersReducedMotion() || from.current === value) {
      from.current = value;
      return setShown(value);
    }
    const start = performance.now();
    const origin = from.current;
    let raf = 0;
    const step = (now: number) => {
      const t = (now - start) / ms;
      from.current = countAt(origin, value, t);
      setShown(t >= 1 ? value : from.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <span className={cn("tabular-nums", className)}>{format(shown)}</span>;
}

/* ── Spring ── */

export interface SpringHandle {
  /** Pull toward `target`. The spring keeps its speed, so a new target mid-flight turns it smoothly. `velocity` (units per second) replaces the speed, e.g. the hand's speed on release. */
  set(target: number, opts?: { velocity?: number }): void;
  /** Put it at `value` at once, at rest. */
  jump(value: number): void;
  stop(): void;
  readonly value: number;
  readonly velocity: number;
  readonly target: number;
  readonly running: boolean;
}

/**
 * A spring for something that follows the hand or can be retargeted mid-flight (an indicator, a thumb, a card let go).
 * It runs on animation frames only while moving and stops itself once settled, snapping to the target. It is solved in
 * closed form, so it lands in the same place at any frame rate. With reduced motion every `set` lands at once.
 * `onUpdate` gets each position: write it to a style there, not to React state.
 */
export function createSpring(
  initial: number,
  {
    config = SPRING.glide,
    onUpdate,
    onRest,
    reduced = prefersReducedMotion,
  }: {
    config?: SpringConfig;
    onUpdate?: (value: number) => void;
    onRest?: (value: number) => void;
    reduced?: () => boolean;
  } = {},
): SpringHandle {
  let s = { x: initial, v: 0 };
  let target = initial;
  let raf = 0;
  let last = 0;
  const settle = () => {
    raf = 0;
    s = { x: target, v: 0 };
    onUpdate?.(target);
    onRest?.(target);
  };
  const tick = (now: number) => {
    s = stepSpring(s, target, now - last, config);
    last = now;
    if (isSettled(s, target, config)) return settle();
    onUpdate?.(s.x);
    raf = requestAnimationFrame(tick);
  };
  return {
    set(next, opts) {
      target = next;
      if (opts?.velocity !== undefined) s = { x: s.x, v: opts.velocity };
      if (reduced()) {
        if (raf) cancelAnimationFrame(raf);
        return settle();
      }
      if (raf) return;
      if (isSettled(s, target, config)) return settle();
      last = performance.now();
      raf = requestAnimationFrame(tick);
    },
    jump(value) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      s = { x: value, v: 0 };
      target = value;
      onUpdate?.(value);
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    get value() {
      return s.x;
    },
    get velocity() {
      return s.v;
    },
    get target() {
      return target;
    },
    get running() {
      return raf !== 0;
    },
  };
}

/**
 * `target` followed by a spring, as a number to render. Still on first render (it starts at the target); later changes
 * glide, keeping speed when the target moves again. For something that updates every frame under the hand, prefer
 * `createSpring` with `onUpdate` writing a style.
 */
export function useSpring(
  target: number,
  config: SpringConfig = SPRING.glide,
): number {
  const [shown, setShown] = useState(target);
  const spring = useRef<SpringHandle | null>(null);
  spring.current ??= createSpring(target, { config, onUpdate: setShown });
  useEffect(() => {
    spring.current?.set(target);
  }, [target]);
  useEffect(() => () => spring.current?.stop(), []);
  return shown;
}

/* ── Odometer ── */

const HIDDEN: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
};

/** One place of an odometer: the digits on the way stacked in a column that slides, clipped to one line. */
function OdometerDigit({
  slot,
  turn,
  ms,
}: {
  slot: OdometerSlot;
  turn: number;
  ms: number;
}) {
  const strip = useRef<HTMLSpanElement>(null);
  const n = slot.path.length;
  const shown = slot.dir === 1 ? slot.path : [...slot.path].reverse();
  const end =
    n > 1 && slot.dir === 1
      ? `translateY(${(-(n - 1) / n) * 100}%)`
      : "translateY(0)";
  useLayoutEffect(() => {
    const el = strip.current;
    if (
      !el ||
      n < 2 ||
      prefersReducedMotion() ||
      typeof el.animate !== "function"
    )
      return;
    // A strong ease-out onto the baseline, no overshoot; a light blur (2px) only while it moves fastest.
    const a = el.animate(odometerFrames(n, slot.dir), {
      duration: ms,
      delay: slot.delay,
      easing: "linear",
      fill: "backwards",
    });
    // A turn cut short by the next one rejects `finished`; that is expected, not an error.
    a.finished?.catch(() => {});
    return () => a.cancel();
  }, [turn]); // eslint-disable-line react-hooks/exhaustive-deps
  if (n < 2) return <span>{slot.char}</span>;
  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        overflow: "hidden",
        verticalAlign: "bottom",
      }}
    >
      <span style={{ visibility: "hidden" }}>{slot.char}</span>
      <span
        ref={strip}
        style={{
          position: "absolute",
          insetInline: 0,
          top: 0,
          display: "flex",
          flexDirection: "column",
          transform: end,
        }}
      >
        {shown.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </span>
    </span>
  );
}

/**
 * A place the new value no longer has (a lost leading digit, or its separator): it rolls out to blank on the carry
 * (down for a smaller number) over the first half of `ms`, then its width closes over the second half. One inline
 * box in one row of text, so the width is the single-row exception: nothing else on the page depends on it.
 * Reduced motion, or no WAAPI: gone at once.
 */
export function OdometerLeave({
  slot,
  turn,
  ms = MOTION.travel,
  className,
}: {
  slot: OdometerSlot;
  turn: number;
  ms?: number;
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const b = box.current;
    const f = face.current;
    if (!b || !f) return;
    if (prefersReducedMotion() || typeof b.animate !== "function") {
      b.style.display = "none";
      return;
    }
    const roll = f.animate(odometerLeaveFrames(slot.dir), {
      duration: ms,
      delay: slot.delay,
      easing: "linear",
      fill: "both",
    });
    const close = b.animate(
      [{ width: `${b.offsetWidth}px` }, { width: "0px" }],
      {
        duration: ms / 2,
        delay: slot.delay + ms / 2,
        easing: EASE.inOut,
        fill: "both",
      },
    );
    for (const a of [roll, close]) a.finished?.catch(() => {});
    return () => {
      roll.cancel();
      close.cancel();
    };
  }, [turn]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span
      ref={box}
      data-su-leave=""
      className={className}
      style={{
        display: "inline-block",
        overflow: "hidden",
        verticalAlign: "bottom",
        whiteSpace: "pre",
      }}
    >
      <span ref={face} style={{ display: "inline-block" }}>
        {slot.char}
      </span>
    </span>
  );
}

/**
 * A number that rolls like an odometer when `value` changes: only the digits that change turn, up for a bigger number
 * and down for a smaller one, one place after another from the right (40ms each, 240ms at most in all), over
 * `ms` (the travel tier). A leading digit the new value loses (134,800 to 55,960) rolls out on the same carry, and
 * its width closes after. Still on first render; instant with reduced motion. Screen readers get the plain text.
 */
export function Odometer({
  value,
  format = (n) => String(Math.round(n)),
  ms = MOTION.travel,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  ms?: number;
  className?: string;
}) {
  const text = format(value);
  const [last, setLast] = useState(() => ({
    value,
    text,
    turn: 0,
    slots: odometerPlan(text, text, 1),
  }));
  let shown = last;
  if (last.text !== text) {
    const dir = value >= last.value ? 1 : -1;
    shown = {
      value,
      text,
      turn: last.turn + 1,
      slots: odometerPlan(last.text, text, dir),
    };
    setLast(shown);
  }
  const { slots, turn } = shown;
  return (
    <span className={cn("inline-flex tabular-nums", className)}>
      <span style={HIDDEN}>{text}</span>
      {/* Digits keep their order under dir="rtl" (a flex row would mirror them). */}
      <span aria-hidden="true" dir="ltr" style={{ display: "inline-flex" }}>
        {slots.map((s) =>
          s.leave ? (
            <OdometerLeave key={s.key} slot={s} turn={turn} ms={ms} />
          ) : s.digit ? (
            <OdometerDigit key={s.key} slot={s} turn={turn} ms={ms} />
          ) : (
            <span key={s.key}>{s.char}</span>
          ),
        )}
      </span>
    </span>
  );
}

/* ── Indicator ── */

export interface IndicatorBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Drives one absolutely placed indicator (a tab underline or pill, a segmented thumb) on the glide spring: `place(box)`
 * springs it to a new box, retargeting from wherever it is mid-flight, and `place(box, true)` puts it there at once
 * (the first measure, a resize). While it moves fast it stretches along its travel, leading edge first, by at most 15%
 * of its size. Position is a transform; the size is written to this one element, which nothing else is laid out
 * around. Reduced motion: at once.
 */
export function useIndicator<T extends HTMLElement>(): {
  ref: RefObject<T | null>;
  place: (box: IndicatorBox, instant?: boolean) => void;
} {
  // Made once. The element holder is a plain object (it is the returned ref), read only inside the spring's paint callback.
  const [api] = useState(() => {
    const target: RefObject<T | null> = { current: null };
    const paint = () => {
      const el = target.current;
      if (!el) return;
      const [x, y, w, h] = [sx.value, sy.value, sw.value, sh.value];
      const vertical = Math.abs(sy.velocity) > Math.abs(sx.velocity);
      const pull = vertical
        ? stretchFor(sy.velocity, h)
        : stretchFor(sx.velocity, w);
      const back = vertical
        ? sy.velocity < 0
          ? pull
          : 0
        : sx.velocity < 0
          ? pull
          : 0;
      el.style.transform = vertical
        ? `translate3d(${x}px, ${y - back}px, 0)`
        : `translate3d(${x - back}px, ${y}px, 0)`;
      el.style.width = `${vertical ? w : w + pull}px`;
      el.style.height = `${vertical ? h + pull : h}px`;
    };
    const sx = createSpring(0, { onUpdate: paint });
    const sy = createSpring(0, { onUpdate: paint });
    const sw = createSpring(0, { onUpdate: paint });
    const sh = createSpring(0, { onUpdate: paint });
    const all = [sx, sy, sw, sh];
    return {
      target,
      place(box: IndicatorBox, instant?: boolean) {
        const to = [box.x, box.y, box.w, box.h];
        all.forEach((s, i) => (instant ? s.jump(to[i]!) : s.set(to[i]!)));
      },
      stop: () => all.forEach((s) => s.stop()),
    };
  });
  useEffect(() => () => api.stop(), [api]);
  return { ref: api.target, place: api.place };
}
