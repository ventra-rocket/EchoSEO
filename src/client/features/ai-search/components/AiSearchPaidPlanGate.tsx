import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { FormattedMessage } from "react-intl";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { Badge } from "@/client/ui/badge";
import { buttonClass } from "@/client/ui/button";
import { SUBSCRIBE_ROUTE } from "@/shared/billing";

// feature/description/bullet copy is caller-owned (each AI-search page has
// its own catalog), so this shared gate takes message ids rather than
// pre-formatted strings — see aiPromptExplorer.paidGate.* / aiBrandLookup
// equivalents for the two current callers.
type Props = {
  featureId: MessageId;
  descriptionId: MessageId;
  bullets: ReadonlyArray<{
    icon: LucideIcon;
    titleId: MessageId;
    bodyId: MessageId;
  }>;
};

export function AiSearchPaidPlanGate({
  featureId,
  descriptionId,
  bullets,
}: Props) {
  return (
    <Section className="max-w-4xl">
      <div className="flex flex-col gap-5 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-xl">
          <Badge>
            <FormattedMessage id="aiPromptExplorer.paidGate.badge" />
          </Badge>
          <h2 className="mt-3 text-lg font-semibold tracking-tight">
            <FormattedMessage
              id="aiPromptExplorer.paidGate.title"
              values={{ feature: <FormattedMessage id={featureId} /> }}
            />
          </h2>
          <p className="mt-1.5 text-sm text-pretty text-muted-foreground">
            <FormattedMessage id={descriptionId} />
          </p>
        </div>
        <Link
          to={SUBSCRIBE_ROUTE}
          search={{ upgrade: true }}
          className={buttonClass("primary", "lg", false, "self-start")}
        >
          <FormattedMessage id="aiPromptExplorer.paidGate.upgrade" />
        </Link>
      </div>
      <ul className="grid gap-6 border-t border-border pt-6 sm:grid-cols-3">
        {bullets.map(({ icon: Icon, titleId, bodyId }) => (
          <li key={titleId}>
            <span
              aria-hidden
              className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground"
            >
              <Icon className="size-4" />
            </span>
            <h3 className="mt-3 text-sm font-semibold">
              <FormattedMessage id={titleId} />
            </h3>
            <p className="mt-1 text-[13px] leading-relaxed text-pretty text-muted-foreground">
              <FormattedMessage id={bodyId} />
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
