import { useState } from "react";
import { AlertCircle, Quote, Swords, TrendingUp } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { AccessGateLoadingState } from "@/client/features/access-gate/AccessGate";
import { AiSearchPaidPlanGate } from "@/client/features/ai-search/components/AiSearchPaidPlanGate";
import { AiSearchSetupGate } from "@/client/features/ai-search/components/AiSearchSetupGate";
import { AiSourceMissingState } from "@/client/features/ai-search/components/AiSources";
import { useAiEngineAccess } from "@/client/features/ai-search/useAiEngineAccess";
import {
  HostedPlanGate,
  type HostedPlanGateState,
} from "@/client/features/billing/HostedPlanGate";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import type { AiVisibilityPromptRow } from "@/types/schemas/ai-visibility";
import { AnswerDrawer } from "./AnswerDrawer";
import { PromptsCard } from "./PromptsCard";
import {
  CitedDomainsCard,
  OverallCard,
  ShareCard,
  TrendCard,
} from "./ResultsPanels";
import { RunControls } from "./RunControls";
import { TrackerSettingsForm } from "./TrackerSettingsForm";
import {
  useAiVisibilityActions,
  useAiVisibilityOverview,
} from "./useAiVisibility";

const PAID_GATE_BULLETS = [
  {
    icon: TrendingUp,
    titleId: "aiVisibility.page.paidGate.prompts.title",
    bodyId: "aiVisibility.page.paidGate.prompts.body",
  },
  {
    icon: Swords,
    titleId: "aiVisibility.page.paidGate.competitors.title",
    bodyId: "aiVisibility.page.paidGate.competitors.body",
  },
  {
    icon: Quote,
    titleId: "aiVisibility.page.paidGate.citations.title",
    bodyId: "aiVisibility.page.paidGate.citations.body",
  },
] as const;

export function AiVisibilityPage({ projectId }: { projectId: string }) {
  return (
    <HostedPlanGate>
      {(planGate) => <PageInner projectId={projectId} planGate={planGate} />}
    </HostedPlanGate>
  );
}

function PageInner({
  projectId,
  planGate,
}: {
  projectId: string;
  planGate: HostedPlanGateState;
}) {
  const access = useAiEngineAccess(projectId);

  if (planGate.isLoading) return null;

  return (
    <div className="px-4 py-4 pb-24 overflow-auto md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">
            <FormattedMessage id="nav.aiVisibility" />
          </h1>
          <p className="text-sm text-base-content/70">
            <FormattedMessage id="aiVisibility.page.subtitle" />
          </p>
        </div>
        {access.isLoading ? (
          <AccessGateLoadingState />
        ) : !access.enabled ? (
          <AiSearchSetupGate
            errorMessage={access.errorMessage ?? access.statusErrorMessage}
            isRefetching={access.isRefetching}
            onRetry={access.onRetry}
          />
        ) : planGate.isFreePlan ? (
          <AiSearchPaidPlanGate
            featureId="nav.aiVisibility"
            descriptionId="aiVisibility.page.paidGate.description"
            bullets={[...PAID_GATE_BULLETS]}
          />
        ) : (
          <TrackerContent projectId={projectId} sources={access.engines} />
        )}
      </div>
    </div>
  );
}

function TrackerContent({
  projectId,
  sources,
}: {
  projectId: string;
  sources: AiEngineSources;
}) {
  const intl = useIntl();
  const overviewQuery = useAiVisibilityOverview(projectId);
  const actions = useAiVisibilityActions(projectId);
  const [showSettings, setShowSettings] = useState(false);
  const [openPrompt, setOpenPrompt] = useState<AiVisibilityPromptRow | null>(
    null,
  );
  const noSource = Object.keys(sources).length === 0;

  if (overviewQuery.isPending) return <AccessGateLoadingState />;
  if (overviewQuery.isError) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error"
      >
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <span>
          {getLocalizedErrorMessage(
            intl,
            overviewQuery.error,
            intl.formatMessage({ id: "aiVisibility.page.loadError" }),
          )}
        </span>
      </div>
    );
  }

  const overview = overviewQuery.data;
  const settingsForm = (
    <TrackerSettingsForm
      key={overview.configured ? "saved" : "new"}
      projectId={projectId}
      settings={overview.settings}
      isNew={!overview.configured}
      sources={sources}
      promptCount={overview.promptCount}
      isSaving={actions.saveSettings.isPending}
      onSave={(input) =>
        actions.saveSettings.mutate(input, {
          onSuccess: () => setShowSettings(false),
        })
      }
    />
  );

  if (!overview.configured) {
    // Setting up a tracker nothing can run would only fail later.
    if (noSource) return <AiSourceMissingState />;
    return (
      <section className="space-y-4 rounded-xl border border-base-300 bg-base-100 p-4">
        <div>
          <h2 className="font-semibold">
            <FormattedMessage id="aiVisibility.settings.setupTitle" />
          </h2>
          <p className="text-sm text-base-content/70">
            <FormattedMessage id="aiVisibility.settings.setupBody" />
          </p>
        </div>
        {settingsForm}
      </section>
    );
  }

  return (
    <>
      {noSource ? <AiSourceMissingState /> : null}
      <RunControls
        overview={overview}
        sources={sources}
        isStarting={actions.runCheck.isPending}
        onRun={() => actions.runCheck.mutate(undefined)}
      />
      <section className="rounded-xl border border-base-300 bg-base-100 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">
            <FormattedMessage id="aiVisibility.settings.title" />
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-expanded={showSettings}
            onClick={() => setShowSettings((value) => !value)}
          >
            <FormattedMessage
              id={
                showSettings
                  ? "aiVisibility.settings.close"
                  : "aiVisibility.settings.edit"
              }
            />
          </button>
        </div>
        {showSettings ? <div className="mt-4">{settingsForm}</div> : null}
      </section>
      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <OverallCard results={overview.results} />
        <TrendCard
          results={overview.results}
          engines={overview.settings.engines}
        />
      </div>
      <PromptsCard
        prompts={overview.results.prompts}
        engines={overview.settings.engines}
        isAdding={actions.addPrompts.isPending}
        onAdd={(input) => actions.addPrompts.mutateAsync(input)}
        onUpdate={(input) => actions.updatePrompt.mutate(input)}
        onRemove={(promptId) => actions.removePrompt.mutate(promptId)}
        onOpen={setOpenPrompt}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <ShareCard results={overview.results} />
        <CitedDomainsCard results={overview.results} />
      </div>
      {openPrompt ? (
        <AnswerDrawer
          projectId={projectId}
          prompt={openPrompt}
          onClose={() => setOpenPrompt(null)}
        />
      ) : null}
    </>
  );
}
