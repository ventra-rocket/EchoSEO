import { cva } from "class-variance-authority";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/client/ui/lib/utils";

export interface SwitchProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  /** Submitted with the form when on, like a checkbox. Off submits nothing. */
  name?: string;
  /** The value submitted when on. Default "on". */
  value?: string;
  /** The form cannot submit while the switch is off. */
  required?: boolean;
  /** The id of a form to join when the switch sits outside it. */
  form?: string;
  /** Active track colour. Default `"primary"` uses `--su-accent` / `--primary`; `"emerald"` uses semantic green. */
  tone?: "primary" | "emerald";
}

/** The track as a cva map. The on state takes its colour from `--su-accent` (default `--primary`), or emerald when `tone="emerald"`. */
export const switchVariants = cva(
  "relative inline-flex h-5 w-8.5 flex-none cursor-pointer items-center rounded-full p-0.5 transition-colors duration-(--su-dur-fast) ease-(--su-ease-out) disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      on: {
        true: "bg-[color:var(--su-accent,var(--color-primary))]",
        false:
          "bg-[color-mix(in_srgb,var(--color-foreground)_16%,transparent)]",
      },
      tone: {
        primary: "",
        emerald: "",
      },
    },
    compoundVariants: [
      {
        on: true,
        tone: "emerald",
        className: "bg-emerald-500 dark:bg-emerald-500",
      },
    ],
    defaultVariants: { on: false, tone: "primary" },
  },
);

/**
 * On/off toggle (role="switch"). Controlled with `checked`, or uncontrolled with `defaultChecked`. Space toggles it and
 * Enter does not, as with a native checkbox. While pressed, the thumb stretches horizontally toward its direction of
 * travel using transform only and snaps across on the glide spring on release. A hidden native checkbox carries `name`,
 * `value`, `required` and `form`, so the switch submits with its form and a form reset puts it back to `defaultChecked`.
 */
export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  disabled,
  id,
  className,
  name,
  value,
  required,
  form,
  tone = "primary",
  ...aria
}: SwitchProps) {
  const [own, setOwn] = useState(defaultChecked);
  const [pressed, setPressed] = useState(false);
  const on = checked ?? own;
  if (disabled && pressed) setPressed(false);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const set = (next: boolean) => {
    if (checked === undefined) setOwn(next);
    onCheckedChange?.(next);
  };
  // The latest values for the reset listener, written after each commit.
  const latest = useRef({ on, defaultChecked, set });
  useEffect(() => {
    latest.current = { on, defaultChecked, set };
  });
  // A form reset puts the switch back to where it started.
  useEffect(() => {
    const f = input.current?.form;
    if (!f) return;
    const onReset = () => {
      const l = latest.current;
      if (l.on !== l.defaultChecked) l.set(l.defaultChecked);
      // The browser resets the native box after this event; line it up with the switch again.
      setTimeout(() => {
        if (input.current) input.current.checked = latest.current.on;
      });
    };
    f.addEventListener("reset", onReset);
    return () => f.removeEventListener("reset", onReset);
  }, [form]);
  const isPressed = pressed && !disabled;
  const control = (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={aria["aria-label"]}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => set(!on)}
        onPointerDown={(e) => {
          if (!disabled && e.button === 0) setPressed(true);
        }}
        onPointerUp={() => setPressed(false)}
        onPointerCancel={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        // Enter belongs to the form (a native checkbox does not toggle on it); Space still toggles.
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
          else if (e.key === " " && !disabled) setPressed(true);
        }}
        onKeyUp={(e) => {
          if (e.key === " ") setPressed(false);
        }}
        onBlur={() => setPressed(false)}
        className={cn(switchVariants({ on, tone }), focusRing)}
      >
        <span
          aria-hidden="true"
          data-slot="switch-thumb"
          data-pressed={isPressed ? "" : undefined}
          className={cn(
            "block size-4 translate-x-0 transition-[translate] duration-(--su-dur-glide) ease-(--su-ease-glide) motion-reduce:transition-none",
            // On sits at the inline end: right in LTR, left in RTL (the track lays the thumb out from the inline start).
            on && "translate-x-3.5 rtl:-translate-x-3.5",
          )}
        >
          <span
            className={cn(
              "block size-full rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-(--su-dur-fast) ease-(--su-ease-out) motion-reduce:transition-none",
              // The press stretch grows toward the side it will travel to, mirrored in RTL.
              on
                ? "origin-right rtl:origin-left"
                : "origin-left rtl:origin-right",
              on &&
                tone === "primary" &&
                "dark:bg-[var(--su-accent-foreground,var(--color-primary-foreground))]",
              isPressed &&
                "scale-x-[1.15] scale-y-[0.94] motion-reduce:scale-100",
            )}
          />
        </span>
      </button>
      {/* Form value only: out of sight, out of the tab order and the accessibility tree. Validation focuses it, so focus moves on to the switch. */}
      <input
        ref={input}
        type="checkbox"
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        value={value}
        required={required}
        form={form}
        disabled={disabled}
        checked={on}
        onChange={() => {}}
        onFocus={() => button.current?.focus()}
        className="pointer-events-none absolute size-px overflow-hidden opacity-0 [clip-path:inset(50%)]"
      />
    </>
  );
  if (!label)
    return <span className={cn("relative", className)}>{control}</span>;
  return (
    <label
      onPointerDown={(e) => {
        if (!disabled && e.button === 0) setPressed(true);
      }}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      className={cn(
        "relative inline-flex cursor-pointer items-center gap-2.5 text-[13.5px]",
        className,
      )}
    >
      {control}
      <span>{label}</span>
    </label>
  );
}
