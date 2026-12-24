import type { ReactNode } from "react";
import { cn } from "@/client/ui/lib/utils";

/** One setting: label and help on the left, the control on the right; stacked on narrow screens. */
export function SettingsRow({
  label,
  description,
  htmlFor,
  children,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  /** id of the control, when the row holds one field. */
  htmlFor?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-2.5 py-4 first:pt-1 last:pb-0 only:pt-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6",
        className,
      )}
    >
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-[13.5px] font-medium">
            {label}
          </label>
        ) : (
          <div className="text-[13.5px] font-medium">{label}</div>
        )}
        {description ? (
          <p className="mt-0.5 text-[13px] text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children ? <div className="min-w-0">{children}</div> : null}
    </div>
  );
}

/** The bar at the foot of a settings card: a hint on the left, its action on the right. */
export function SettingsFooter({
  hint,
  children,
}: {
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="-mx-5 mt-5 -mb-5 flex flex-wrap items-center gap-3 border-t border-border bg-muted/40 px-5 py-3">
      {hint ? (
        <div className="min-w-0 flex-1 basis-48 text-[13px] text-muted-foreground">
          {hint}
        </div>
      ) : null}
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}
