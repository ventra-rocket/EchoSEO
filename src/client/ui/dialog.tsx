import { useIntl } from "react-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/client/ui/lib/utils";
import { Button } from "./button";

/*
 * Motion, all CSS: the panel fades in from 4px below and goes back the same way on close (the native dialog
 * stays painted through `overlay` / `display` with allow-discrete). As a bottom sheet (phones) it slides from
 * and back to the bottom edge. Reduced motion: opacity only.
 */
const MOTION = `
[data-su-dialog]{opacity:1;translate:0 0;transition:opacity var(--su-dur,180ms) var(--su-ease-out,cubic-bezier(.22,1,.36,1)),translate var(--su-dur,180ms) var(--su-ease-out,cubic-bezier(.22,1,.36,1)),overlay var(--su-dur,180ms) allow-discrete,display var(--su-dur,180ms) allow-discrete}
[data-su-dialog]:not([open]){opacity:0;translate:0 4px;transition-duration:var(--su-dur-fast,120ms)}
@starting-style{[data-su-dialog][open]{opacity:0;translate:0 4px}}
[data-su-dialog]::backdrop{opacity:1;transition:opacity var(--su-dur,180ms) var(--su-ease-out,cubic-bezier(.22,1,.36,1)),overlay var(--su-dur,180ms) allow-discrete,display var(--su-dur,180ms) allow-discrete}
[data-su-dialog]:not([open])::backdrop{opacity:0;transition-duration:var(--su-dur-fast,120ms)}
@starting-style{[data-su-dialog][open]::backdrop{opacity:0}}
@media (max-width:639px){
  [data-su-dialog][data-sheet]{opacity:1;translate:0 0}
  [data-su-dialog][data-sheet]:not([open]){opacity:1;translate:0 100%}
  @starting-style{[data-su-dialog][data-sheet][open]{opacity:1;translate:0 100%}}
}
@media (prefers-reduced-motion:reduce){
  [data-su-dialog],[data-su-dialog]:not([open]),[data-su-dialog]::backdrop,[data-su-dialog]:not([open])::backdrop{translate:0 0!important;transition-duration:0s!important}
  [data-su-dialog]:not([open]){opacity:0!important}
}
`;

/**
 * Modal dialog on the native <dialog> element: focus is trapped and Escape closes it
 * for free. Controlled with `open` / `onOpenChange`.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
  className,
  bodyClassName,
  sheet,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Usually the actions, e.g. Cancel / Confirm buttons. */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Replaces the default body padding ("px-5 py-2"), e.g. for a list that scrolls edge to edge. */
  bodyClassName?: string;
  /** Below 640px, open as a bottom sheet: full width, rounded top, slides up. */
  sheet?: boolean;
  /** Small buttons in the header, before Close (e.g. a Hide that keeps work running). Ghost `size="sm"` buttons fit. */
  actions?: ReactNode;
}) {
  const intl = useIntl();
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // showModal() focuses the first focusable element, the close button. Prefer one marked data-autofocus, else the
      // dialog itself, so no focus ring shows before the person has done anything.
      (d.querySelector<HTMLElement>("[data-autofocus]") ?? d).focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <style href="su-dialog" precedence="default">
        {MOTION}
      </style>
      <dialog
        ref={ref}
        data-su-dialog
        tabIndex={-1}
        data-sheet={sheet || undefined}
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        onCancel={(e) => {
          e.preventDefault();
          onOpenChange(false);
        }}
        onPointerDown={(e) => {
          pressedBackdrop.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          // A press on the backdrop closes it. One that began inside, such as selecting text and letting go outside, does not.
          if (e.target === e.currentTarget && pressedBackdrop.current)
            onOpenChange(false);
        }}
        className={cn(
          "m-auto w-[calc(100%-2rem)] overflow-visible outline-none rounded-2xl border bg-popover p-0 text-[13.5px] open:flex open:flex-col text-popover-foreground shadow-[0_24px_64px_-16px_rgb(0_0_0/0.35)]",
          "backdrop:bg-black/40 backdrop:backdrop-blur-[2px]",
          size === "sm" ? "max-w-sm" : size === "lg" ? "max-w-2xl" : "max-w-md",
          sheet &&
            [
              "max-sm:mx-0 max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)]",
            ].join(" "),
          className,
        )}
      >
        <div className="flex flex-none items-start gap-3 px-5 pb-2 pt-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-semibold tracking-tight">
              {title}
            </h2>
            {description && (
              <p
                id={descId}
                className="mt-1 leading-relaxed text-muted-foreground"
              >
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="-mt-1 flex flex-none items-center gap-0.5">
              {actions}
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            aria-label={intl.formatMessage({ id: "common.action.close" })}
            onClick={() => onOpenChange(false)}
            className="-mr-2 -mt-1"
            icon={
              <svg viewBox="0 0 16 16">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            }
          />
        </div>
        {/* Only the body scrolls. The dialog itself stays unclipped: a popover or menu inside it is fixed with the dialog
          as its containing block, so the dialog's own overflow would cut it off at the edge; the body's does not. Without a footer the body is
          last and takes the dialog's bottom corners, so nothing inside pokes past them. */}
        {children && (
          <div
            className={cn(
              "min-h-0 overflow-y-auto last:rounded-b-[inherit]",
              bodyClassName ?? "px-5 py-2",
            )}
          >
            {children}
          </div>
        )}
        {footer && (
          <div
            className={cn(
              "mt-2 flex flex-none justify-end gap-2 rounded-b-2xl border-t bg-muted/30 px-5 py-3",
              sheet && "max-sm:rounded-b-none",
            )}
          >
            {footer}
          </div>
        )}
      </dialog>
    </>
  );
}
