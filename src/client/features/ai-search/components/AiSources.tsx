import type { ReactNode } from "react";
import { ExternalLink, KeyRound } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { DataforseoKeyMissingState } from "@/client/features/access-gate/DataforseoKeyMissingState";
import type { MessageId } from "@/client/i18n/messages";
import { buttonClass } from "@/client/ui/button";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import {
  estimateAiSourceUsage,
  OPENROUTER_ANSWER_USD,
  type AiAnswerSource,
  type AiEngineSources,
} from "@/shared/ai-answer-source";
import type { PromptExplorerModel } from "@/types/schemas/ai-search";

const SETUP_GUIDE_URL =
  "https://github.com/ventra-rocket/EchoSEO/blob/main/docs/AI_VISIBILITY.md";

const LABEL_IDS: Record<AiAnswerSource, MessageId> = {
  cloro: "aiSource.label.cloro",
  openrouter: "aiSource.label.openrouter",
  dataforseo: "aiSource.label.dataforseo",
};

/** Names the service that asks an engine, or says there is none. */
export function AiSourceLabel({
  source,
}: {
  source: AiAnswerSource | undefined;
}) {
  return (
    <FormattedMessage id={source ? LABEL_IDS[source] : "aiSource.label.none"} />
  );
}

/** What asking `prompts` prompts takes from each service. */
export function AiSourceCosts({
  engines,
  sources,
  prompts,
}: {
  engines: PromptExplorerModel[];
  sources: AiEngineSources;
  prompts: number;
}) {
  const formatUsd = useFormatUsd();
  return (
    <ul className="space-y-1">
      {estimateAiSourceUsage(engines, sources, prompts).map((usage) => (
        <li key={usage.source}>
          <FormattedMessage
            id={`aiSource.cost.${usage.source}`}
            values={{
              answers: usage.answers,
              credits: usage.credits,
              low: formatUsd(usage.answers * OPENROUTER_ANSWER_USD.low),
              high: formatUsd(usage.answers * OPENROUTER_ANSWER_USD.high),
            }}
          />
        </li>
      ))}
    </ul>
  );
}

/** Shown when nothing can ask any engine. */
export function AiSourceMissingState() {
  const formatUsd = useFormatUsd();
  // Hosted workspaces cannot set server keys; their way in is DataForSEO.
  if (isHostedClientAuthMode()) return <DataforseoKeyMissingState />;
  return (
    <Section
      flush
      title={<FormattedMessage id="aiSource.missing.title" />}
      description={<FormattedMessage id="aiSource.missing.body" />}
      actions={
        <a
          href={SETUP_GUIDE_URL}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("primary", "lg")}
        >
          <FormattedMessage id="aiSource.missing.docs" />
          <ExternalLink aria-hidden />
        </a>
      }
    >
      <ul className="divide-y divide-border">
        <KeyRow name="OPENROUTER_API_KEY">
          <FormattedMessage
            id="aiSource.missing.openrouter"
            values={{
              low: formatUsd(OPENROUTER_ANSWER_USD.low),
              high: formatUsd(OPENROUTER_ANSWER_USD.high),
            }}
          />
        </KeyRow>
        <KeyRow name="CLORO_API_KEY">
          <FormattedMessage id="aiSource.missing.cloro" />
        </KeyRow>
        <KeyRow name="DATAFORSEO_API_KEY">
          <FormattedMessage id="aiSource.missing.dataforseo" />
        </KeyRow>
      </ul>
    </Section>
  );
}

function KeyRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3.5 px-5 py-4">
      <span
        aria-hidden
        className="flex size-9 flex-none items-center justify-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-4"
      >
        <KeyRound />
      </span>
      <div className="min-w-0 text-sm">
        <code className="font-mono text-[13px] font-medium break-all">
          {name}
        </code>
        <p className="mt-0.5 max-w-2xl text-[13px] text-pretty text-muted-foreground">
          {children}
        </p>
      </div>
    </li>
  );
}

function useFormatUsd() {
  const intl = useIntl();
  return (value: number) =>
    intl.formatNumber(value, { style: "currency", currency: "USD" });
}
