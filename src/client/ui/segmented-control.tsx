import { cva } from "class-variance-authority";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { useIndicator } from "@/client/ui/lib/motion";

export interface SegmentedOption {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  /** Native hover tooltip, useful for icon-only options. */
  title?: string;
  /** Accessible name when the option shows only an icon (it replaces the label as the spoken name). */
  ariaLabel?: string;
  /** `role="tablist"` only: the id of this tab, so a panel can point back with aria-labelledby. */
  id?: string;
  /** `role="tablist"` only: the id of the panel this tab controls (aria-controls). */
  controls?: string;
}

export type SegmentedTone = "neutral" | "accent";

/** The sliding thumb as a cva map. `accent` fills it with `--su-accent` (default `--primary`) and the chosen label with `--su-accent-foreground`. */
/**
 * The thumb rides the glide spring to the chosen option (lib useIndicator): it retargets mid-flight when you pick again,
 * and stretches up to 15% along its travel while it moves fast. Before the first measure it sits by CSS.
 */
export const segmentedThumbVariants = cva(
  "absolute inset-y-0.5 left-0.5 rounded-[8px] will-change-transform",
  {
    variants: {
      tone: {
        neutral:
          "bg-card shadow-[0_0_0_1px_var(--color-border),0_1px_3px_rgb(0_0_0/0.08)] dark:bg-[color-mix(in_srgb,var(--color-foreground)_12%,var(--color-card))]",
        accent:
          "bg-[color:var(--su-accent,var(--color-primary))] shadow-[0_1px_3px_rgb(0_0_0/0.12)]",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

/** A row of mutually exclusive options (role="radiogroup") with a sliding thumb. */
export function SegmentedControl({
  options,
  value,
  defaultValue,
  onValueChange,
  size = "md",
  tone = "neutral",
  role = "radiogroup",
  disabled,
  className,
  "aria-label": label,
}: {
  options: SegmentedOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  size?: "sm" | "md";
  /** `accent` fills the selected segment with --su-accent. */
  tone?: SegmentedTone;
  /**
   * `radiogroup` (default): a choice. `tablist`: the options are tabs that switch a panel; give each option an
   * `id` and `controls`, and mark the panel role="tabpanel" with aria-labelledby. Same thumb, same arrow keys.
   */
  role?: "radiogroup" | "tablist";
  /** Shows the current value but takes no input. */
  disabled?: boolean;
  className?: string;
  "aria-label": string;
}) {
  const [own, setOwn] = useState(defaultValue ?? options[0]?.value);
  const current = value ?? own;
  const name = useId();
  const ref = useRef<HTMLDivElement>(null);
  const tabs = role === "tablist";
  const found = options.findIndex((o) => o.value === current);
  // A value that matches no option (a custom range, say): no thumb, and the first option takes the tab stop.
  const index = Math.max(0, found);
  // The thumb: placed by CSS on the server and the first paint, then measured and moved by the spring.
  const { ref: thumbRef, place } = useIndicator<HTMLSpanElement>();
  const placed = useRef(false);
  const selected = options[index]?.value;
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || selected === undefined) return;
    const measure = (instant: boolean) => {
      const b = root.querySelector<HTMLElement>(
        `[data-value="${CSS.escape(selected)}"]`,
      );
      if (b)
        place(
          {
            x: b.offsetLeft,
            y: b.offsetTop,
            w: b.offsetWidth,
            h: b.offsetHeight,
          },
          instant,
        );
    };
    measure(!placed.current);
    // After the first measure the spring owns the box: drop the CSS placement. Written to the element, not through
    // state, so the switch lands in this same frame; React renders the same placement strings every time and never
    // writes them back.
    const thumb = thumbRef.current;
    if (!placed.current && thumb)
      Object.assign(thumb.style, {
        top: "0px",
        left: "0px",
        bottom: "auto",
        translate: "none",
      });
    placed.current = true;
    if (typeof ResizeObserver === "undefined") return;
    // Only a real resize puts it in place at once; the observer's first call (same size) must not cut a glide short.
    let size = `${root.offsetWidth}x${root.offsetHeight}`;
    const ro = new ResizeObserver(() => {
      const now = `${root.offsetWidth}x${root.offsetHeight}`;
      if (now === size) return;
      size = now;
      measure(true);
    });
    ro.observe(root);
    return () => ro.disconnect();
  }, [selected, options, place, thumbRef]);
  // The server and first-paint placement. Only the variables change between renders, so React never rewrites the
  // width or translate the spring has taken over.
  const thumbStyle = {
    "--seg-i": index,
    "--seg-n": options.length,
    width: "calc((100% - 4px) / var(--seg-n))",
    translate: "calc(var(--seg-i) * 100%) 0",
  } as CSSProperties;

  const set = (v: string) => {
    if (disabled) return;
    if (value === undefined) setOwn(v);
    onValueChange?.(v);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key === "Home" || e.key === "End") && !disabled) {
      e.preventDefault();
      const edge = options[e.key === "Home" ? 0 : options.length - 1];
      if (!edge) return;
      set(edge.value);
      ref.current
        ?.querySelector<HTMLButtonElement>(
          `[data-value="${CSS.escape(edge.value)}"]`,
        )
        ?.focus();
      return;
    }
    const d =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!d || disabled) return;
    e.preventDefault();
    const next = options[(index + d + options.length) % options.length];
    if (!next) return;
    set(next.value);
    ref.current
      ?.querySelector<HTMLButtonElement>(
        `[data-value="${CSS.escape(next.value)}"]`,
      )
      ?.focus();
  };
  return (
    <div
      ref={ref}
      role={role}
      aria-label={label}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={cn(
        "relative inline-grid auto-cols-fr grid-flow-col rounded-[10px] bg-muted p-0.5",
        disabled && "opacity-55",
        className,
      )}
    >
      <span
        aria-hidden="true"
        ref={thumbRef}
        data-thumb=""
        style={{ ...thumbStyle, opacity: found < 0 ? 0 : undefined }}
        className={segmentedThumbVariants({ tone })}
      />
      {options.map((o, i) => {
        const on = o.value === current;
        return (
          <button
            key={o.value}
            type="button"
            id={tabs ? o.id : undefined}
            role={tabs ? "tab" : "radio"}
            aria-checked={tabs ? undefined : on}
            aria-selected={tabs ? on : undefined}
            aria-controls={tabs ? o.controls : undefined}
            aria-label={o.ariaLabel}
            title={o.title}
            data-value={o.value}
            name={tabs ? undefined : name}
            disabled={disabled}
            tabIndex={on || (found < 0 && i === 0) ? 0 : -1}
            onClick={() => set(o.value)}
            className={cn(
              "relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[8px] font-medium whitespace-nowrap transition-colors duration-(--su-dur-fast) ease-(--su-ease-out) [&_svg]:size-3.5",
              size === "sm"
                ? "h-6 px-2.5 text-xs pointer-coarse:h-8"
                : "h-7 px-3 text-[13px] pointer-coarse:h-9",
              on
                ? tone === "accent"
                  ? "text-[color:var(--su-accent-foreground,var(--color-primary-foreground))]"
                  : "text-foreground"
                : "text-muted-foreground",
              !on && !disabled && "hover:text-foreground",
              disabled && "cursor-not-allowed",
              focusRing,
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
