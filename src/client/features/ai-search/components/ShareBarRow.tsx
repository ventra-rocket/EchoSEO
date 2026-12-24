import type { ReactNode } from "react";
import { Badge } from "@/client/ui/badge";
import { cn } from "@/client/ui/lib/utils";

/** One brand of a share ranking: its count, its share, and a bar for the eye. */
export function ShareBarRow({
  name,
  isOwn,
  ownLabel,
  barPct,
  count,
  share,
}: {
  name: string;
  isOwn: boolean;
  ownLabel: ReactNode;
  /** Bar length, 0 to 100. */
  barPct: number;
  count: ReactNode;
  share: ReactNode;
}) {
  return (
    <li className="px-5 py-3">
      <div className="flex items-baseline gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("truncate", isOwn && "font-medium")}>{name}</span>
          {isOwn ? (
            <Badge size="sm" tone="success">
              {ownLabel}
            </Badge>
          ) : null}
        </span>
        <span className="ml-auto flex-none text-[13px] text-muted-foreground tabular-nums">
          {count}
        </span>
        <span className="w-11 flex-none text-right font-medium tabular-nums">
          {share}
        </span>
      </div>
      <div
        aria-hidden
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full",
            isOwn ? "bg-primary" : "bg-muted-foreground/45",
          )}
          style={{ width: `${barPct}%` }}
        />
      </div>
    </li>
  );
}
