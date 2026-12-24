import { createPortal } from "react-dom";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Badge, type BadgeTone } from "@/client/ui/badge";
import { cn, focusRing } from "@/client/ui/lib/utils";
import type { KeywordIntent } from "@/types/keywords";
import { FloatingTooltip, useFloatingTooltip } from "./FloatingTooltip";

const TONES: Record<KeywordIntent, BadgeTone> = {
  informational: "info",
  commercial: "warning",
  transactional: "success",
  navigational: "neutral",
  unknown: "neutral",
};

const DESCRIPTION_IDS: Record<
  KeywordIntent,
  { labelId: MessageId; descriptionId: MessageId }
> = {
  informational: {
    labelId: "keywordUi.intent.informational.label",
    descriptionId: "keywordUi.intent.informational.description",
  },
  commercial: {
    labelId: "keywordUi.intent.commercial.label",
    descriptionId: "keywordUi.intent.commercial.description",
  },
  transactional: {
    labelId: "keywordUi.intent.transactional.label",
    descriptionId: "keywordUi.intent.transactional.description",
  },
  navigational: {
    labelId: "keywordUi.intent.navigational.label",
    descriptionId: "keywordUi.intent.navigational.description",
  },
  unknown: {
    labelId: "keywordUi.intent.unknown.label",
    descriptionId: "keywordUi.intent.unknown.description",
  },
};

export function IntentBadge({ intent }: { intent: KeywordIntent }) {
  const intl = useIntl();
  const tooltip = useFloatingTooltip<HTMLSpanElement>({ delayMs: 0 });
  const { labelId, descriptionId } = DESCRIPTION_IDS[intent];
  const label = intl.formatMessage({ id: labelId });
  const description = intl.formatMessage({ id: descriptionId });

  return (
    <span
      ref={tooltip.triggerRef}
      className={cn("inline-flex cursor-help rounded-md", focusRing)}
      tabIndex={0}
      aria-label={intl.formatMessage(
        { id: "keywordUi.intent.ariaLabel" },
        { label },
      )}
      aria-describedby={tooltip.isOpen ? tooltip.tooltipId : undefined}
      onMouseEnter={tooltip.open}
      onMouseLeave={tooltip.close}
      onFocus={tooltip.open}
      onBlur={tooltip.close}
      onKeyDown={(e) => {
        if (e.key === "Escape") tooltip.close();
      }}
    >
      {intent === "unknown" ? (
        <span className="px-1.5 text-muted-foreground">–</span>
      ) : (
        <Badge size="sm" tone={TONES[intent]}>
          {label}
        </Badge>
      )}
      {tooltip.isOpen && typeof document !== "undefined"
        ? createPortal(
            <FloatingTooltip id={tooltip.tooltipId} position={tooltip.position}>
              <span className="block font-semibold">{label}</span>
              <span className="mt-1 block">{description}</span>
            </FloatingTooltip>,
            document.body,
          )
        : null}
    </span>
  );
}
