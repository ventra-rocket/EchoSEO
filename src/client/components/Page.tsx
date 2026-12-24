import type { ReactNode } from "react";
import { cn } from "@/client/ui/lib/utils";

/**
 * The frame every signed-in screen sits in: one width, one rhythm, and a header
 * with the title, one line on what the page is for, and its actions.
 */
export function Page({
  title,
  description,
  badge,
  actions,
  back,
  width = "wide",
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Beside the title, e.g. a status. */
  badge?: ReactNode;
  actions?: ReactNode;
  /** A link above the title, on pages opened from a list. */
  back?: ReactNode;
  /** "narrow" for forms and settings. */
  width?: "wide" | "narrow";
  children: ReactNode;
}) {
  return (
    <div className="px-4 pt-6 pb-24 md:px-8 md:pt-8 md:pb-12">
      <div
        className={cn(
          "mx-auto flex flex-col gap-6",
          width === "wide" ? "max-w-7xl" : "max-w-3xl",
        )}
      >
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            {back ? <div className="mb-2">{back}</div> : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-tight text-balance break-words">
                {title}
              </h1>
              {badge}
            </div>
            {description ? (
              <div className="mt-1.5 max-w-2xl text-sm text-pretty text-muted-foreground">
                {description}
              </div>
            ) : null}
          </div>
          {actions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          ) : null}
        </header>
        {children}
      </div>
    </div>
  );
}

/** A titled card. `flush` lets a table or list run to its edges. */
export function Section({
  title,
  description,
  actions,
  flush = false,
  className,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-xs",
        className,
      )}
    >
      {title || actions ? (
        <div
          className={cn(
            "flex flex-wrap items-start justify-between gap-3 px-5 pt-4.5",
            flush ? "border-b border-border pb-4" : "pb-3",
          )}
        >
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-tight">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          {actions}
        </div>
      ) : null}
      <div className={flush ? "" : cn("px-5 pb-5", !title && "pt-5")}>
        {children}
      </div>
    </section>
  );
}
