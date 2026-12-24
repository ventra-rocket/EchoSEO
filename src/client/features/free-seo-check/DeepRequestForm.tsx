import { useState, type FormEvent } from "react";
import { ArrowRight, MailCheck } from "lucide-react";
import { FREE_SEO_CHECK_DEEP_START_PATH } from "@/shared/free-seo-check";
import type { Locale } from "@/client/i18n/config";
import { LEGAL_PRIVACY_PATH_BY_LOCALE } from "@/shared/legal";
import { LEGAL_CHROME_COPY } from "@/client/features/legal/legal-chrome-copy";
import { Button } from "@/client/ui/button";
import { fieldClass } from "@/client/ui/field-class";
import { cn, focusRing } from "@/client/ui/lib/utils";
import { Skeleton } from "@/client/ui/skeleton";
import { CHECK_RESULT_COPY } from "./check-result-copy";
import { STATUS_BADGE } from "./score-presentation";
import { TurnstileWidget } from "./TurnstileWidget";
import { DeepTierPitch } from "./DeepTierPitch";
import { useTurnstileSiteKey } from "./use-turnstile-site-key";

const ERROR_TEXT = "text-[13px] text-red-600 dark:text-red-400";

/**
 * Email-gated entry point to the Deep report.
 *
 * The Deep tier is double opt-in (deep-start.ts): this only requests the check;
 * nothing crawls until the recipient clicks the link in the confirmation email.
 * That is both the GDPR lawful basis and the joe-job-spam guard, so the copy
 * must not promise a report is already on its way.
 *
 * Turnstile renders per mount, so this form gets its own unconsumed token —
 * the Lite check already spent its one.
 */
export function DeepRequestForm({
  url,
  metricCount,
  as,
  locale,
}: {
  /** The URL the visitor just ran the Lite check against. */
  url: string;
  metricCount: number;
  as?: "h2" | "h3";
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale].deepForm;
  const challenge = useTurnstileSiteKey();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Bumping this remounts the Turnstile widget, which is the only way to get a
  // fresh token: deep-start verifies (and so consumes) the token before it
  // screens the email, so a rejected submit — a disposable address, say — burns
  // the token even though the visitor only has to fix a typo. Without the
  // remount the retry button stays disabled until Turnstile self-refreshes.
  const [challengeAttempt, setChallengeAttempt] = useState(0);
  /**
   * The mounted widget failed to load or render. The submit button is gated on
   * a token this widget can no longer mint, so without an explicit retry the
   * form is a dead end. The retry is user-initiated — remounting from inside
   * `onLoadError` would loop forever when the script is blocked outright.
   */
  const [challengeFailed, setChallengeFailed] = useState(false);

  function retryChallenge() {
    setChallengeFailed(false);
    setErrorMessage(null);
    setChallengeAttempt((attempt) => attempt + 1);
  }

  function failWith(message: string) {
    setErrorMessage(message);
    setStatus("error");
    setTurnstileToken(null);
    setChallengeAttempt((attempt) => attempt + 1);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!turnstileToken || !consent) return;

    setStatus("loading");
    setErrorMessage(null);
    try {
      const response = await fetch(FREE_SEO_CHECK_DEEP_START_PATH, {
        method: "POST",
        headers: { "content-type": "application/json" },
        // `locale` rides along so the confirmation email and the report page
        // come back in the language the visitor ran the check in.
        body: JSON.stringify({
          url,
          email,
          consent: true,
          turnstileToken,
          locale,
        }),
      });

      if (!response.ok) {
        const body = await response
          .json<{ error?: string }>()
          .catch(() => null);
        failWith(copy.errors[body?.error ?? ""] ?? copy.errorDefault);
        return;
      }

      setStatus("sent");
    } catch {
      failWith(copy.errorDefault);
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <span
          className={cn(
            "grid size-9 place-items-center rounded-xl",
            STATUS_BADGE.pass,
          )}
          aria-hidden="true"
        >
          <MailCheck className="size-4.5" />
        </span>
        <p className="mt-3 text-[15px] font-semibold tracking-tight">
          {copy.sentTitle}
        </p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
          {copy.sentBodyBefore}{" "}
          <span className="font-medium break-all text-foreground">{email}</span>
          {copy.sentBodyAfter}
        </p>
        {/* Our sending domain is new, so mail providers do not trust it yet
            and this mail can land in spam. Nothing runs until the link is
            clicked, so someone who never finds it waits forever for a report
            that was never started — saying so costs a line and saves them. */}
        <p className="mt-3 border-t border-border pt-3 text-[13px] leading-relaxed text-muted-foreground">
          {copy.sentSpamHint}
        </p>
      </div>
    );
  }

  const busy = status === "loading";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
    >
      <DeepTierPitch metricCount={metricCount} as={as} locale={locale} />

      <div className="mt-4 space-y-3.5">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium">{copy.emailLabel}</span>
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={copy.emailPlaceholder}
            className={cn(fieldClass, "h-10 px-3")}
            autoComplete="email"
            aria-describedby={errorMessage ? "fsc-deep-error" : undefined}
          />
        </label>

        {/* `checkbox-sm`, not `-xs`: this is a consent control at 16px, under
            the 24px target size WCAG 2.2 asks for, and it gates a form that
            collects an email address. */}
        <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
          <input
            type="checkbox"
            name="consent"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="checkbox checkbox-sm checkbox-primary mt-0.5"
          />
          <span>
            {copy.consentLabel}{" "}
            {/* Asking for an email beside a consent box, with no way to read
                what happens to it, is the wrong place to make someone hunt. */}
            <a
              href={LEGAL_PRIVACY_PATH_BY_LOCALE[locale]}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "rounded-sm text-foreground underline underline-offset-2",
                focusRing,
              )}
            >
              {LEGAL_CHROME_COPY[locale].privacyLinkLabel}
            </a>
          </span>
        </label>

        {challengeFailed ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="alert" className={ERROR_TEXT}>
              {copy.challengeLoadError}
            </p>
            <Button variant="secondary" size="sm" onClick={retryChallenge}>
              {copy.challengeRetry}
            </Button>
          </div>
        ) : challenge.status === "ready" ? (
          <TurnstileWidget
            key={challengeAttempt}
            siteKey={challenge.siteKey}
            locale={locale}
            onToken={(token) => {
              // A token that lands after a failure report supersedes it —
              // clear the failed state so the retry UI can't sit beside a
              // form that is actually ready to submit.
              setChallengeFailed(false);
              setTurnstileToken(token);
            }}
            onExpire={() => setTurnstileToken(null)}
            onLoadError={() => setChallengeFailed(true)}
          />
        ) : challenge.status === "unconfigured" ? (
          <p className="text-[13px] text-muted-foreground">
            {copy.unconfigured}
          </p>
        ) : challenge.status === "unavailable" ? (
          // The config could not be loaded, which is not the same fact as
          // "not configured" — say so without promising a retry we don't have.
          <p role="alert" className={ERROR_TEXT}>
            {copy.challengeLoadError}
          </p>
        ) : (
          <div role="status">
            <Skeleton className="h-[65px] w-full rounded-lg" />
          </div>
        )}

        {errorMessage ? (
          // `role="alert"` so the failure is announced when it appears; the id
          // ties it to the email input above, which most of these errors
          // (disposable inbox, malformed address) are about.
          <p id="fsc-deep-error" role="alert" className={ERROR_TEXT}>
            {errorMessage}
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="h-10 w-full"
          disabled={busy || !consent || !turnstileToken || email.length === 0}
          iconRight={busy ? undefined : <ArrowRight />}
        >
          {busy ? copy.submitLoading : copy.submitIdle}
        </Button>
      </div>
    </form>
  );
}
