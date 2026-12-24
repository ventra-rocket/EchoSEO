import { Check, CircleAlert, CircleSlash, Clock, Minus, X } from "lucide-react";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { cn } from "@/client/ui/lib/utils";
import type {
  AiVisibilityPromptEngineCell,
  AiVisibilityRate,
} from "@/types/schemas/ai-visibility";

/** "40%" or a dash when no answer completed. */
export function RateText({ rate }: { rate: AiVisibilityRate | undefined }) {
  const intl = useIntl();
  if (!rate || rate.rate === null) {
    return <span className="text-muted-foreground">—</span>;
  }
  return <>{intl.formatNumber(rate.rate / 100, { style: "percent" })}</>;
}

const LATEST: Record<
  NonNullable<AiVisibilityPromptEngineCell["latest"]> | "none",
  { icon: typeof Check; className: string; labelId: MessageId }
> = {
  mentioned: {
    icon: Check,
    className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    labelId: "aiVisibility.prompts.cell.mentioned",
  },
  not_mentioned: {
    icon: X,
    className: "bg-muted text-muted-foreground",
    labelId: "aiVisibility.prompts.cell.notMentioned",
  },
  not_shown: {
    icon: CircleSlash,
    className: "bg-muted text-muted-foreground",
    labelId: "aiVisibility.prompts.cell.notShown",
  },
  failed: {
    icon: CircleAlert,
    className: "bg-amber-500/14 text-amber-800 dark:text-amber-300",
    labelId: "aiVisibility.prompts.cell.failed",
  },
  pending: {
    icon: Clock,
    className: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    labelId: "aiVisibility.prompts.cell.pending",
  },
  none: {
    icon: Minus,
    className: "text-muted-foreground",
    labelId: "aiVisibility.prompts.cell.none",
  },
};

/** Latest answer state (icon and tint) plus the mention rate over recent checks. */
export function EngineCell({
  cell,
}: {
  cell: AiVisibilityPromptEngineCell | undefined;
}) {
  const intl = useIntl();
  const state = LATEST[cell?.latest ?? "none"];
  const Icon = state.icon;
  const label = intl.formatMessage({ id: state.labelId });
  return (
    <span
      title={label}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium tabular-nums",
        state.className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      <span className="sr-only">{label}</span>
      {cell && cell.rate !== null ? <RateText rate={cell} /> : null}
    </span>
  );
}
