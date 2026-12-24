import { useState, type ReactNode } from "react";
import { Quote, Settings2, Swords, TrendingUp } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { Page, Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { AiGateLoadingState } from "@/client/features/ai-search/components/AiGateLoadingState";
import { AiSearchPaidPlanGate } from "@/client/features/ai-search/components/AiSearchPaidPlanGate";
import { AiSearchSetupGate } from "@/client/features/ai-search/components/AiSearchSetupGate";
import { AiSourceMissingState } from "@/client/features/ai-search/components/AiSources";
import { useAiEngineAccess } from "@/client/features/ai-search/useAiEngineAccess";
import {
  HostedPlanGate,
  type HostedPlanGateState,
} from "@/client/features/billing/HostedPlanGate";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";
import { Skeleton, SkeletonList } from "@/client/ui/skeleton";
import type { AiEngineSources } from "@/shared/ai-answer-source";
import type { AiVisibilityPromptRow } from "@/types/schemas/ai-visibility";
import { AnswerDrawer } from "./AnswerDrawer";
import { PromptsCard } from "./PromptsCard";
import { CitedDomainsCard, ShareCard, TrendCard } from "./ResultsPanels";
import { RunCheckButton, RunSummary } from "./RunControls";
import {
  TRACKER_SETTINGS_FORM_ID,
  TrackerSettingsForm,
} from "./TrackerSettingsForm";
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

  if (!planGate.isLoading && !access.isLoading) {
    if (!access.enabled) {
      return (
        <TrackingPage>
          <AiSearchSetupGate
            errorMessage={access.errorMessage ?? access.statusErrorMessage}
            isRefetching={access.isRefetching}
            onRetry={access.onRetry}
          />
        </TrackingPage>
      );
    }
    if (planGate.isFreePlan) {
      return (
        <TrackingPage>
          <AiSearchPaidPlanGate
            featureId="nav.aiVisibility"
            descriptionId="aiVisibility.page.paidGate.description"
            bullets={PAID_GATE_BULLETS}
          />
        </TrackingPage>
      );
    }
    return <TrackerContent projectId={projectId} sources={access.engines} />;
  }
  return (
    <TrackingPage>
      <AiGateLoadingState />
    </TrackingPage>
  );
}

function TrackingPage({
  actions,
  children,
}: {
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Page
      title={<FormattedMessage id="nav.aiVisibility" />}
      description={<FormattedMessage id="aiVisibility.page.subtitle" />}
      actions={actions}
    >
      {children}
    </Page>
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

  if (overviewQuery.isPending) {
    return (
      <TrackingPage>
        <TrackerLoadingState />
      </TrackingPage>
    );
  }
  if (overviewQuery.isError) {
    return (
      <TrackingPage>
        <QueryErrorAlert
          message={getLocalizedErrorMessage(
            intl,
            overviewQuery.error,
            intl.formatMessage({ id: "aiVisibility.page.loadError" }),
          )}
          onRetry={() => void overviewQuery.refetch()}
          isRetrying={overviewQuery.isFetching}
        />
      </TrackingPage>
    );
  }

  const overview = overviewQuery.data;
  const settingsForm = (
    <TrackerSettingsForm
      projectId={projectId}
      settings={overview.settings}
      isNew={!overview.configured}
      sources={sources}
      promptCount={overview.promptCount}
      onSave={(input) =>
        actions.saveSettings.mutate(input, {
          onSuccess: () => setShowSettings(false),
        })
      }
    />
  );
  const saveButton = (
    <Button
      type="submit"
      form={TRACKER_SETTINGS_FORM_ID}
      loading={actions.saveSettings.isPending}
    >
      <FormattedMessage id="aiVisibility.settings.save" />
    </Button>
  );

  if (!overview.configured) {
    return (
      <TrackingPage>
        {/* Setting up a tracker nothing can run would only fail later. */}
        {noSource ? (
          <AiSourceMissingState />
        ) : (
          <Section
            className="max-w-4xl"
            title={<FormattedMessage id="aiVisibility.settings.setupTitle" />}
            description={
              <FormattedMessage id="aiVisibility.settings.setupBody" />
            }
          >
            <div className="pt-2">{settingsForm}</div>
            <div className="mt-6 flex justify-end border-t border-border pt-4">
              {saveButton}
            </div>
          </Section>
        )}
      </TrackingPage>
    );
  }

  const { results, settings } = overview;
  return (
    <TrackingPage
      actions={
        <>
          <Button
            variant="secondary"
            size="lg"
            icon={<Settings2 />}
            onClick={() => setShowSettings(true)}
          >
            <FormattedMessage id="aiVisibility.settings.edit" />
          </Button>
          {/* Without prompts the page's one action is adding them. */}
          {overview.promptCount > 0 ? (
            <RunCheckButton
              overview={overview}
              sources={sources}
              isStarting={actions.runCheck.isPending}
              onRun={() => actions.runCheck.mutate(undefined)}
            />
          ) : null}
        </>
      }
    >
      {noSource ? <AiSourceMissingState /> : null}
      <RunSummary overview={overview} />
      {overview.promptCount > 0 ? (
        <TrendCard results={results} engines={settings.engines} />
      ) : null}
      <PromptsCard
        prompts={results.prompts}
        engines={settings.engines}
        isAdding={actions.addPrompts.isPending}
        onAdd={(input) => actions.addPrompts.mutateAsync(input)}
        onUpdate={(input) => actions.updatePrompt.mutate(input)}
        onRemove={(promptId) => actions.removePrompt.mutate(promptId)}
        onOpen={setOpenPrompt}
      />
      {results.overall.completed > 0 ? (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <ShareCard results={results} />
          <CitedDomainsCard results={results} />
        </div>
      ) : null}
      {showSettings ? (
        <Dialog
          sheet
          open
          size="lg"
          onOpenChange={setShowSettings}
          title={<FormattedMessage id="aiVisibility.settings.title" />}
          footer={
            <>
              <Button variant="ghost" onClick={() => setShowSettings(false)}>
                <FormattedMessage id="common.action.cancel" />
              </Button>
              {saveButton}
            </>
          }
        >
          {settingsForm}
        </Dialog>
      ) : null}
      {openPrompt ? (
        <AnswerDrawer
          projectId={projectId}
          prompt={openPrompt}
          onClose={() => setOpenPrompt(null)}
        />
      ) : null}
    </TrackingPage>
  );
}

function TrackerLoadingState() {
  const label = useIntl().formatMessage({ id: "ui.loading" });
  return (
    <>
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-72 w-full rounded-2xl" />
      <Section>
        <SkeletonList rows={4} label={label} />
      </Section>
    </>
  );
}
