import {
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp, Check, Globe, Sparkles } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { Spinner } from "@/client/ui/spinner";
import { FREE_ONBOARDING_QUESTION_LIMIT } from "@/shared/onboardingChat";

export const CHAT_LINK = cn(
  "cursor-pointer rounded-sm font-medium text-primary underline-offset-2 hover:underline",
  focusRing,
);

const CHIP = cn(
  "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-left text-[13px] font-medium transition-colors",
  focusRing,
);

/** The assistant's avatar beside everything it says. */
export function AssistantMark() {
  return (
    <span
      className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary"
      aria-hidden="true"
    >
      <Sparkles className="size-4" />
    </span>
  );
}

const DISCUSSIONS_URL = "https://github.com/ventra-rocket/EchoSEO/discussions";

// The paid plan's monthly price. Was written as a literal "$10" twice — the
// headline figure and the "Includes $10 of usage credits" sentence — which is
// how the two drift apart. One number, formatted per locale at both sites.
const PAID_PLAN_PRICE_USD = 10;

// One message id per bullet in the upgrade sidebar's feature list. An array of
// ids (rather than an array of strings mapped through `intl.formatMessage`)
// keeps the id visible at the definition site and lets `<FormattedMessage>`
// render each bullet directly.
const UPGRADE_FEATURE_IDS: readonly MessageId[] = [
  "onboardingChat.upgrade.feature.core",
  "onboardingChat.upgrade.feature.gsc",
  "onboardingChat.upgrade.feature.mcp",
  "onboardingChat.upgrade.feature.creditsRollover",
];

/**
 * A suggestion chip's stable identity (`key`, compared for dedup/highlighting)
 * separated from its localized display text (`label`). `label` also becomes
 * the literal chat message sent when the chip is clicked — see the identity
 * vs. display-text split in OnboardingChatConversation.tsx.
 */
export type SuggestionOption = { key: string; label: string };

export function SuggestedQuestions({
  questions,
  primaryKeys = [],
  onSelect,
}: {
  questions: SuggestionOption[];
  primaryKeys?: string[];
  onSelect: (question: SuggestionOption) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 sm:ml-10">
      {questions.map((question) =>
        primaryKeys.includes(question.key) ? (
          <button
            key={question.key}
            type="button"
            className={cn(
              CHIP,
              "border-primary/30 bg-primary/8 text-primary hover:bg-primary/14",
            )}
            onClick={() => onSelect(question)}
          >
            <Sparkles className="size-3.5" />
            {question.label}
          </button>
        ) : (
          <button
            key={question.key}
            type="button"
            className={cn(CHIP, "border-border bg-card hover:bg-muted")}
            onClick={() => onSelect(question)}
          >
            {question.label}
          </button>
        ),
      )}
    </div>
  );
}

export function WelcomeMessage({
  domain,
  checkoutError,
  isStartingCheckout,
  onUpgrade,
}: {
  domain: string;
  checkoutError: string | null;
  isStartingCheckout: boolean;
  onUpgrade: () => void;
}) {
  return (
    <div className="flex gap-3">
      <AssistantMark />
      <div className="min-w-0 flex-1 space-y-4 pt-0.5 text-sm leading-relaxed">
        <div className="space-y-3">
          <p>
            <FormattedMessage id="onboardingChat.welcome.greeting" />
          </p>
          <p>
            <FormattedMessage id="onboardingChat.welcome.upgradeExplainer" />
          </p>
          <p>
            <FormattedMessage
              id="onboardingChat.welcome.helpLinks"
              values={{
                communityLink: (chunks) => (
                  <a
                    href={DISCUSSIONS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className={CHAT_LINK}
                  >
                    {chunks}
                  </a>
                ),
                emailLink: (chunks) => (
                  <a
                    href="mailto:ventrarocket.work@gmail.com"
                    className={CHAT_LINK}
                  >
                    {chunks}
                  </a>
                ),
              }}
            />
          </p>
          <p>
            <FormattedMessage
              id="onboardingChat.welcome.analyzePrompt"
              values={{
                domain: <span className="font-medium">{domain}</span>,
              }}
            />
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs lg:hidden">
          <p className="font-medium">
            <FormattedMessage id="onboardingChat.welcome.mobileCalloutTitle" />
          </p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            <FormattedMessage
              id="onboardingChat.welcome.mobileCalloutBody"
              values={{ domain }}
            />
          </p>
          <Button
            className="mt-3"
            disabled={isStartingCheckout}
            onClick={onUpgrade}
          >
            <FormattedMessage
              id={
                isStartingCheckout
                  ? "onboardingChat.upgrade.redirecting"
                  : "onboardingChat.upgrade.cta"
              }
            />
          </Button>
          {checkoutError ? (
            <p
              role="alert"
              className="mt-2 text-[13px] text-red-600 dark:text-red-400"
            >
              {checkoutError}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// Left-rail upgrade CTA. Hidden below `lg` (the inline callout + remaining
// hint cover narrow viewports).
export function UpgradeSidebar({
  domain,
  questionsUsed,
  isStartingCheckout,
  onUpgrade,
}: {
  domain: string;
  questionsUsed: number;
  isStartingCheckout: boolean;
  onUpgrade: () => void;
}) {
  const intl = useIntl();
  const used = Math.min(questionsUsed, FREE_ONBOARDING_QUESTION_LIMIT);
  const progress = (used / FREE_ONBOARDING_QUESTION_LIMIT) * 100;
  // Computed once, reused both as the large standalone price and inside the
  // "Includes {price}..." sentence below. `intl.formatNumber` rather than
  // `<FormattedNumber style="currency">`: same output, and it matches every
  // other currency site in the app (RankTrackingTableParts, CheckConfirmModal,
  // SavedKeywordsTable) instead of tripping the DOM `style`-prop lint rule.
  const priceDisplay = intl.formatNumber(PAID_PLAN_PRICE_USD, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  return (
    <aside className="hidden w-88 shrink-0 flex-col overflow-y-auto border-r border-border bg-card lg:flex">
      <div className="flex items-center gap-3 border-b border-border px-6 py-4 text-[13px] text-muted-foreground">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
          <Globe className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="font-medium text-foreground">
            <FormattedMessage id="onboardingChat.upgrade.previewingLabel" />
          </p>
          <p className="truncate" title={domain}>
            {domain}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 px-6 py-6">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold tracking-tight tabular-nums">
              {priceDisplay}
            </span>
            <span className="text-sm text-muted-foreground">
              <FormattedMessage id="onboardingChat.upgrade.perMonthSuffix" />
            </span>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
            <FormattedMessage
              id="onboardingChat.upgrade.priceIncludes"
              values={{ price: priceDisplay }}
            />
          </p>
        </div>

        <ul className="space-y-3 border-t border-border pt-5">
          {UPGRADE_FEATURE_IDS.map((id) => (
            <li key={id} className="flex gap-2.5 text-sm leading-snug">
              <Check className="mt-0.5 size-4 flex-shrink-0 text-primary" />
              <span>
                <FormattedMessage id={id} />
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-auto space-y-3 pt-2">
          <Button
            size="lg"
            className="h-10 w-full"
            disabled={isStartingCheckout}
            onClick={onUpgrade}
          >
            <FormattedMessage
              id={
                isStartingCheckout
                  ? "onboardingChat.upgrade.redirecting"
                  : "onboardingChat.upgrade.ctaFull"
              }
            />
          </Button>
          <p className="text-center text-[13px] leading-relaxed text-muted-foreground">
            <FormattedMessage
              id="onboardingChat.upgrade.communityPrompt"
              values={{
                communityLink: (chunks) => (
                  <a
                    href={DISCUSSIONS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className={CHAT_LINK}
                  >
                    {chunks}
                  </a>
                ),
              }}
            />
          </p>
        </div>
      </div>

      <div className="space-y-2 border-t border-border px-6 py-4">
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/9"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full bg-primary transition-all motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="text-[13px] text-muted-foreground tabular-nums">
          <FormattedMessage
            id="onboardingChat.upgrade.questionsUsed"
            values={{ used, limit: FREE_ONBOARDING_QUESTION_LIMIT }}
          />
        </p>
      </div>
    </aside>
  );
}

// Replaces the composer once a free user exhausts their question allowance.
export function ChatGate({
  isStartingCheckout,
  onUpgrade,
}: {
  isStartingCheckout: boolean;
  onUpgrade: () => void;
}) {
  return (
    <div className="shrink-0 px-4 pb-4 sm:px-6">
      <div className="mx-auto w-full max-w-2xl rounded-2xl border border-border bg-card p-5 text-center shadow-sm">
        <p className="text-[15px] font-semibold tracking-tight">
          <FormattedMessage
            id="onboardingChat.gate.allQuestionsUsed"
            values={{ limit: FREE_ONBOARDING_QUESTION_LIMIT }}
          />
        </p>
        <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-pretty text-muted-foreground">
          <FormattedMessage id="onboardingChat.gate.description" />
        </p>
        <Button
          size="lg"
          className="mt-4"
          disabled={isStartingCheckout}
          onClick={onUpgrade}
        >
          <FormattedMessage
            id={
              isStartingCheckout
                ? "onboardingChat.upgrade.redirecting"
                : "onboardingChat.upgrade.ctaFull"
            }
          />
        </Button>
        <p className="mt-2.5 text-xs text-muted-foreground">
          <FormattedMessage id="onboardingChat.gate.moneyBackGuarantee" />
        </p>
      </div>
    </div>
  );
}

export function ChatComposer({
  busy,
  onSend,
}: {
  busy: boolean;
  onSend: (text: string) => void;
}) {
  const intl = useIntl();
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-grow the textarea up to a few lines, then scroll. Resetting height to
  // `auto` first lets it shrink as well as grow.
  useLayoutEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, [value]);

  function submit() {
    const text = value.trim();
    if (!text || busy) return;
    onSend(text);
    setValue("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submit();
  }

  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-end gap-2 rounded-2xl border border-border bg-card p-2 pl-3.5 shadow-sm transition-colors focus-within:border-primary"
    >
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={handleKey}
        rows={1}
        placeholder={intl.formatMessage({
          id: "onboardingChat.composer.placeholder",
        })}
        className="max-h-40 flex-1 resize-none border-0 bg-transparent py-1.5 text-sm leading-relaxed outline-none placeholder:text-muted-foreground focus:outline-none"
      />
      <Button
        type="submit"
        size="lg"
        aria-label={intl.formatMessage({
          id: "onboardingChat.composer.sendAriaLabel",
        })}
        disabled={busy || !value.trim()}
        icon={busy ? <Spinner label="" /> : <ArrowUp />}
      />
    </form>
  );
}
