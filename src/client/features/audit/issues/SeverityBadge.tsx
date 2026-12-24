import type { IntlShape } from "react-intl";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Badge, type BadgeTone } from "@/client/ui/badge";

const SEVERITIES: Record<string, { label: MessageId; tone: BadgeTone }> = {
  critical: { label: "audit.issues.severity.critical", tone: "danger" },
  high: { label: "audit.issues.severity.high", tone: "warning" },
  low: { label: "audit.issues.severity.low", tone: "neutral" },
};

/** The server sends a stable slug; an unknown one is shown as it came. */
export function severityLabel(intl: IntlShape, severity: string): string {
  const known = SEVERITIES[severity];
  return known ? intl.formatMessage({ id: known.label }) : severity;
}

export function severityTone(severity: string): BadgeTone {
  return SEVERITIES[severity]?.tone ?? "neutral";
}

export function SeverityBadge({ severity }: { severity: string }) {
  const intl = useIntl();
  return (
    <Badge tone={severityTone(severity)} dot>
      {severityLabel(intl, severity)}
    </Badge>
  );
}
