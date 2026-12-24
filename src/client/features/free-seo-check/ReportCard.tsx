import type { ReactNode } from "react";
import { cn } from "@/client/ui/lib/utils";

/** The report's one card: a title row, then content that runs to its edges. */
export function ReportCard({
  title,
  as: Heading = "h2",
  description,
  aside,
  className,
  children,
}: {
  title: string;
  /** The level that keeps the page's outline whole. */
  as?: "h2" | "h3";
  description?: ReactNode;
  /** Right of the title: a count, a score, tabs. */
  aside?: ReactNode;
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
      <div className="border-b border-border px-4 py-4 sm:px-5">
        <div className="flex items-center justify-between gap-4">
          <Heading className="min-w-0 text-[15px] font-semibold tracking-tight">
            {title}
          </Heading>
          {aside ? <div className="shrink-0">{aside}</div> : null}
        </div>
        {description ? (
          <p className="mt-0.5 text-[13px] leading-relaxed text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
