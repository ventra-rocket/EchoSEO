import { KeyRound } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { DataforseoKeyMissingState } from "@/client/features/access-gate/DataforseoKeyMissingState";
import type { MessageId } from "@/client/i18n/messages";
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
    <section className="space-y-3 rounded-2xl border border-dashed border-base-300 bg-base-100/70 p-6">
      <h2 className="flex items-center gap-2 font-medium">
        <KeyRound className="size-5 shrink-0 text-base-content/50" />
        <FormattedMessage id="aiSource.missing.title" />
      </h2>
      <p className="max-w-2xl text-sm text-base-content/70">
        <FormattedMessage id="aiSource.missing.body" />
      </p>
      <ul className="max-w-2xl list-disc space-y-1.5 pl-5 text-sm text-base-content/70">
        <li>
          <FormattedMessage
            id="aiSource.missing.openrouter"
            values={{
              low: formatUsd(OPENROUTER_ANSWER_USD.low),
              high: formatUsd(OPENROUTER_ANSWER_USD.high),
            }}
          />
        </li>
        <li>
          <FormattedMessage id="aiSource.missing.cloro" />
        </li>
        <li>
          <FormattedMessage id="aiSource.missing.dataforseo" />
        </li>
      </ul>
      <a
        href={SETUP_GUIDE_URL}
        target="_blank"
        rel="noreferrer"
        className="link link-primary inline-block text-sm font-medium"
      >
        <FormattedMessage id="aiSource.missing.docs" />
      </a>
    </section>
  );
}

function useFormatUsd() {
  const intl = useIntl();
  return (value: number) =>
    intl.formatNumber(value, { style: "currency", currency: "USD" });
}
