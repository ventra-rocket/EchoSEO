import { ArrowRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import { useIntl, type IntlShape } from "react-intl";
import {
  CLIENT_WEBSITE_COUNT_OPTION_LABELS,
  CLIENT_WEBSITE_COUNT_OPTIONS,
  CLIENT_WORK_FOR,
  INTEREST_OPTION_LABELS,
  INTEREST_OPTIONS,
  ONBOARDING_LAST_STEP,
  type OnboardingAnswers,
  SOURCE_OPTION_LABELS,
  SOURCE_OPTIONS,
  WORK_FOR_OPTION_LABELS,
  WORK_FOR_OPTIONS,
} from "@/client/features/onboarding/onboardingModel";
import { SearchConsoleOnboardingStep } from "@/client/features/onboarding/SearchConsoleOnboardingStep";
import { OnboardingChoiceGroup } from "@/client/features/onboarding/OnboardingChoiceGroup";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Stepper } from "@/client/ui/stepper";

type PostSignupOnboardingProps = {
  firstName: string;
  title?: string;
  helperText?: string;
  step: number;
  answers: OnboardingAnswers;
  onAnswersChange: (answers: OnboardingAnswers) => void;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onFinish: (mcpSetupIntent: "yes" | "no") => void;
  onUpgradeAcknowledged: () => void;
  isSaving: boolean;
  accountMenu: ReactNode;
};

/** One per step, in order. */
const STEP_LABELS: readonly MessageId[] = [
  "onboarding.progress.interests",
  "onboarding.progress.workFor",
  "onboarding.progress.source",
  "onboarding.progress.searchConsole",
  "onboarding.progress.mcp",
];

const CARD_FOOTER =
  "flex flex-wrap items-center gap-2 border-t border-border bg-muted/30 px-5 py-4 sm:px-6";

/** Cap for step 0; shared by the `maxSelections` prop and its own copy. */
const MAX_INTERESTS = 3;

/**
 * Resolves each canonical, DB-stored option value to its current-locale
 * label. The value itself never changes — only the label a user sees.
 */
function localizedOptions<T extends string>(
  intl: IntlShape,
  options: readonly T[],
  labels: Record<T, MessageId>,
): { value: T; label: string }[] {
  return options.map((value) => ({
    value,
    label: intl.formatMessage({ id: labels[value] }),
  }));
}

export function PostSignupOnboarding({
  firstName,
  title,
  helperText,
  step,
  answers,
  onAnswersChange,
  onNext,
  onBack,
  onSkip,
  onFinish,
  onUpgradeAcknowledged,
  isSaving,
  accountMenu,
}: PostSignupOnboardingProps) {
  const intl = useIntl();
  const canContinue =
    step === 0
      ? answers.selectedInterests.length > 0
      : step === 1
        ? Boolean(answers.workFor)
        : step === 2
          ? Boolean(answers.source)
          : true;

  const updateAnswers = (patch: Partial<OnboardingAnswers>) =>
    onAnswersChange({ ...answers, ...patch });

  // After a successful checkout the user lands on the GSC step with
  // `?checkout=success`. Show a one-time "you're in" screen (same layout as the
  // steps) and only reveal the actual GSC step once they continue, which drops
  // the param.
  const justUpgraded =
    step === 3 &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("checkout") === "success";

  if (justUpgraded) {
    return (
      <OnboardingFrame
        accountMenu={accountMenu}
        title={intl.formatMessage({ id: "onboarding.upgrade.title" })}
        helperText={intl.formatMessage({ id: "onboarding.upgrade.subtitle" })}
      >
        <div className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">
            {intl.formatMessage({ id: "onboarding.upgrade.cardTitle" })}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">
            {intl.formatMessage({ id: "onboarding.upgrade.cardBody" })}
          </p>
        </div>
        <div className={CARD_FOOTER}>
          <Button
            size="lg"
            className="ml-auto"
            iconRight={<ArrowRight />}
            onClick={onUpgradeAcknowledged}
          >
            {intl.formatMessage({ id: "onboarding.action.continue" })}
          </Button>
        </div>
      </OnboardingFrame>
    );
  }

  return (
    <OnboardingFrame
      accountMenu={accountMenu}
      title={
        title ??
        (firstName
          ? intl.formatMessage(
              { id: "onboarding.welcome.namedTitle" },
              { firstName },
            )
          : intl.formatMessage({ id: "onboarding.welcome.title" }))
      }
      helperText={
        helperText ?? intl.formatMessage({ id: "onboarding.welcome.helper" })
      }
    >
      <div className="border-b border-border px-3 py-5 sm:px-5">
        <Stepper
          size="sm"
          current={step}
          aria-label={intl.formatMessage({ id: "onboarding.progress.label" })}
          steps={STEP_LABELS.map((id) => ({
            id,
            // Five labels do not fit a phone; the step count below still says
            // where the reader is.
            title: (
              <span className="max-sm:sr-only">
                {intl.formatMessage({ id })}
              </span>
            ),
          }))}
        />
      </div>

      <div className="p-5 sm:p-6">
        <p className="mb-1.5 text-[13px] text-muted-foreground tabular-nums">
          {intl.formatMessage(
            { id: "onboarding.progress.step" },
            { step: step + 1, total: ONBOARDING_LAST_STEP + 1 },
          )}
        </p>
        {step === 0 ? (
          <OnboardingChoiceGroup
            title={intl.formatMessage({
              id: "onboarding.step.interests.title",
            })}
            description={intl.formatMessage(
              { id: "onboarding.step.interests.description" },
              { max: MAX_INTERESTS },
            )}
            maxSelections={MAX_INTERESTS}
            options={localizedOptions(
              intl,
              INTEREST_OPTIONS,
              INTEREST_OPTION_LABELS,
            )}
            selectedValues={answers.selectedInterests}
            onToggle={(value) => {
              updateAnswers({
                selectedInterests: answers.selectedInterests.includes(value)
                  ? answers.selectedInterests.filter((item) => item !== value)
                  : [...answers.selectedInterests, value],
              });
            }}
            otherValue={answers.interestOther}
            onOtherChange={(interestOther) => updateAnswers({ interestOther })}
            multiple
          />
        ) : step === 1 ? (
          <OnboardingChoiceGroup
            title={intl.formatMessage({ id: "onboarding.step.workFor.title" })}
            options={localizedOptions(
              intl,
              WORK_FOR_OPTIONS,
              WORK_FOR_OPTION_LABELS,
            )}
            selectedValues={answers.workFor ? [answers.workFor] : []}
            onToggle={(workFor) => updateAnswers({ workFor })}
            otherValue={answers.workForOther}
            onOtherChange={(workForOther) => updateAnswers({ workForOther })}
            followUp={{
              showForValue: CLIENT_WORK_FOR,
              label: intl.formatMessage({
                id: "onboarding.step.workFor.clientCountLabel",
              }),
              options: localizedOptions(
                intl,
                CLIENT_WEBSITE_COUNT_OPTIONS,
                CLIENT_WEBSITE_COUNT_OPTION_LABELS,
              ),
              value: answers.clientWebsiteCount,
              onChange: (clientWebsiteCount) =>
                updateAnswers({ clientWebsiteCount }),
            }}
          />
        ) : step === 2 ? (
          <OnboardingChoiceGroup
            title={intl.formatMessage({ id: "onboarding.step.source.title" })}
            options={localizedOptions(
              intl,
              SOURCE_OPTIONS,
              SOURCE_OPTION_LABELS,
            )}
            selectedValues={answers.source ? [answers.source] : []}
            onToggle={(source) => updateAnswers({ source })}
            otherValue={answers.sourceOther}
            onOtherChange={(sourceOther) => updateAnswers({ sourceOther })}
          />
        ) : step === 3 ? (
          <SearchConsoleOnboardingStep />
        ) : (
          <McpRecommendation />
        )}
      </div>

      {step < ONBOARDING_LAST_STEP ? (
        <div className={CARD_FOOTER}>
          <Button
            variant="secondary"
            size="lg"
            disabled={step === 0 || isSaving}
            onClick={onBack}
          >
            {intl.formatMessage({ id: "onboarding.action.back" })}
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="ml-auto"
            disabled={isSaving}
            onClick={onSkip}
          >
            {intl.formatMessage({ id: "onboarding.action.skip" })}
          </Button>
          <Button
            size="lg"
            iconRight={<ArrowRight />}
            disabled={!canContinue || isSaving}
            onClick={onNext}
          >
            {intl.formatMessage({ id: "onboarding.action.continue" })}
          </Button>
        </div>
      ) : (
        <div className={CARD_FOOTER}>
          <Button
            variant="secondary"
            size="lg"
            disabled={isSaving}
            onClick={onBack}
          >
            {intl.formatMessage({ id: "onboarding.action.back" })}
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="ml-auto"
            disabled={isSaving}
            onClick={() => onFinish("no")}
          >
            {intl.formatMessage({ id: "onboarding.mcp.notNow" })}
          </Button>
          <Button
            size="lg"
            className="max-sm:order-first max-sm:w-full"
            iconRight={<ArrowRight />}
            disabled={isSaving}
            onClick={() => onFinish("yes")}
          >
            {intl.formatMessage({ id: "onboarding.mcp.setup" })}
          </Button>
        </div>
      )}
    </OnboardingFrame>
  );
}

/** Logo, greeting and one card, shared by every step. */
function OnboardingFrame({
  accountMenu,
  title,
  helperText,
  children,
}: {
  accountMenu: ReactNode;
  title: string;
  helperText: string;
  children: ReactNode;
}) {
  return (
    <div className="w-full max-w-xl py-12 sm:py-6">
      {accountMenu}
      <div className="mb-7 text-center">
        <EchoSeoLogo className="mx-auto size-10" />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-balance">
          {title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-balance text-muted-foreground">
          {helperText}
        </p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {children}
      </div>
    </div>
  );
}

function McpRecommendation() {
  const intl = useIntl();
  // Two of these are the same fact as the step-0 interest options — one id
  // each, reused here rather than re-spelled.
  const capabilityIds: MessageId[] = [
    "onboarding.option.keywordResearch",
    "onboarding.option.competitorResearch",
    "onboarding.mcp.capability.linkProspecting",
  ];

  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">
        {intl.formatMessage({ id: "onboarding.mcp.title" })}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">
        {intl.formatMessage({ id: "onboarding.mcp.pitch" })}
      </p>
      <ul className="mt-5 divide-y divide-border rounded-xl border border-border text-sm">
        {capabilityIds.map((capabilityId) => (
          <li
            key={capabilityId}
            className="flex items-center gap-2.5 px-3.5 py-3"
          >
            <Check
              className="size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            {intl.formatMessage({ id: capabilityId })}
          </li>
        ))}
      </ul>
    </div>
  );
}
