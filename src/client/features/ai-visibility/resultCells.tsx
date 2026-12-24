import { Check, CircleAlert, CircleSlash, Clock, Minus, X } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import type {
  AiVisibilityPromptEngineCell,
  AiVisibilityRate,
} from "@/types/schemas/ai-visibility";

/** "40%" or a dash when no answer completed. */
export function RateText({ rate }: { rate: AiVisibilityRate | undefined }) {
  const intl = useIntl();
  if (!rate || rate.rate === null) {
    return <span className="text-base-content/40">—</span>;
  }
  return <>{intl.formatNumber(rate.rate / 100, { style: "percent" })}</>;
}

const LATEST: Record<
  NonNullable<AiVisibilityPromptEngineCell["latest"]> | "none",
  { icon: typeof Check; className: string; labelId: MessageId }
> = {
  mentioned: {
    icon: Check,
    className: "text-success",
    labelId: "aiVisibility.prompts.cell.mentioned",
  },
  not_mentioned: {
    icon: X,
    className: "text-base-content/50",
    labelId: "aiVisibility.prompts.cell.notMentioned",
  },
  not_shown: {
    icon: CircleSlash,
    className: "text-base-content/40",
    labelId: "aiVisibility.prompts.cell.notShown",
  },
  failed: {
    icon: CircleAlert,
    className: "text-warning",
    labelId: "aiVisibility.prompts.cell.failed",
  },
  pending: {
    icon: Clock,
    className: "text-info",
    labelId: "aiVisibility.prompts.cell.pending",
  },
  none: {
    icon: Minus,
    className: "text-base-content/30",
    labelId: "aiVisibility.prompts.cell.none",
  },
};

/** Latest answer state (icon) plus the mention rate over recent checks. */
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
    <span className="inline-flex items-center gap-1 tabular-nums">
      <Icon className={`size-4 ${state.className}`} aria-label={label}>
        <title>{label}</title>
      </Icon>
      <span className="text-xs">
        <RateText rate={cell} />
      </span>
    </span>
  );
}

export function NoDataText() {
  return (
    <span className="text-sm text-base-content/50">
      <FormattedMessage id="aiVisibility.results.noData" />
    </span>
  );
}
