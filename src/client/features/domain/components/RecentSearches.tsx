import type { ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { Button } from "@/client/ui/button";

/** Past lookups, one click from being opened again. */
export function RecentSearches({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <Section flush title={title}>
      <ul className="divide-y divide-border">{children}</ul>
    </Section>
  );
}

/** For the button or link that `RecentSearchRow` gets as `open`. */
export const RECENT_SEARCH_OPEN_CLASS =
  "flex min-w-0 flex-1 cursor-pointer items-center gap-4 self-stretch py-3 pl-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset";

export function RecentSearchRow({
  open,
  removeLabel,
  onRemove,
}: {
  open: ReactNode;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <li className="group flex items-center gap-1 pr-3 transition-colors hover:bg-muted/50">
      {open}
      <Button
        variant="ghost"
        size="sm"
        icon={<X />}
        aria-label={removeLabel}
        title={removeLabel}
        onClick={onRemove}
      />
    </li>
  );
}

export function RecentSearchLabel({
  name,
  detail,
  timestamp,
}: {
  name: string;
  detail: ReactNode;
  timestamp: number;
}) {
  const intl = useIntl();
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{name}</span>
        <span className="block truncate text-[13px] text-muted-foreground">
          {detail}
        </span>
      </span>
      <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
        {intl.formatDate(timestamp, { month: "short", day: "numeric" })}
      </span>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </>
  );
}
