import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/client/ui/lib/utils";

export type Stat = {
  label: ReactNode;
  value: ReactNode;
  /** The change since the period before, already formatted. */
  delta?: { text: string; improved: boolean; title?: string } | null;
  detail?: ReactNode;
  icon?: ReactNode;
};

/** The page's key numbers in one bordered row, two across on phones. */
export function StatStrip({
  stats,
  label,
  className,
}: {
  stats: Stat[];
  /** Accessible name of the group. */
  label?: string;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-xs lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none",
        className,
      )}
    >
      {stats.map((stat, index) => (
        <div
          key={index}
          className={cn(
            "min-w-0 bg-card px-5 py-4",
            // The last of an odd number fills its row on phones.
            stats.length % 2 === 1 &&
              index === stats.length - 1 &&
              "col-span-2 lg:col-span-1",
          )}
        >
          <StatBody {...stat} />
        </div>
      ))}
    </section>
  );
}

export function StatBody({ label, value, delta, detail, icon }: Stat) {
  return (
    <>
      <div className="flex items-center gap-2 text-[13px] text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="text-[1.625rem] leading-tight font-semibold tracking-tight tabular-nums">
          {value}
        </span>
        {delta ? <DeltaBadge {...delta} /> : null}
      </div>
      {detail ? (
        <div className="mt-1 text-[13px] text-muted-foreground">{detail}</div>
      ) : null}
    </>
  );
}

/** The arrow shows which way it moved for the user: up is better. */
export function DeltaBadge({
  text,
  improved,
  title,
}: {
  text: string;
  improved: boolean;
  title?: string;
}) {
  const Arrow = improved ? ArrowUp : ArrowDown;
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums [&_svg]:size-3",
        improved
          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
          : "bg-red-500/10 text-red-700 dark:text-red-300",
      )}
    >
      <Arrow aria-hidden />
      {text}
    </span>
  );
}
