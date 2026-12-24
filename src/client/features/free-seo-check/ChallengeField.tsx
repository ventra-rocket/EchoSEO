import type { Locale } from "@/client/i18n/config";
import { Skeleton } from "@/client/ui/skeleton";
import { TurnstileWidget } from "./TurnstileWidget";
import type { LandingCopy } from "./landing-copy";
import type { TurnstileSiteKeyState } from "./use-turnstile-site-key";

/**
 * The landing form's challenge field, labelled like the URL input above it so
 * the third-party iframe reads as a form field. The min-height reserves the
 * widget's 65px so the form doesn't jump while the script loads. The loading/
 * unconfigured/unavailable states stand in for the widget when there is
 * nothing to render.
 */
export function ChallengeField({
  copy,
  locale,
  challenge,
  challengeAttempt,
  onToken,
  onExpire,
  onLoadError,
}: {
  copy: LandingCopy;
  locale: Locale;
  challenge: TurnstileSiteKeyState;
  /** Bumped by the parent to remount the widget for a fresh token. */
  challengeAttempt: number;
  onToken: (token: string) => void;
  onExpire: () => void;
  onLoadError: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <span id="fsc-challenge-label" className="block text-[13px] font-medium">
        {copy.challengeLabel}
      </span>
      <div
        role="group"
        aria-labelledby="fsc-challenge-label"
        className="grid min-h-[65px] items-center"
      >
        {challenge.status === "ready" ? (
          <TurnstileWidget
            key={challengeAttempt}
            siteKey={challenge.siteKey}
            locale={locale}
            onToken={onToken}
            onExpire={onExpire}
            onLoadError={onLoadError}
          />
        ) : challenge.status === "loading" ? (
          <div role="status">
            <Skeleton className="h-[65px] w-full rounded-lg" />
          </div>
        ) : (
          <p
            className="text-sm text-amber-700 dark:text-amber-300"
            role="alert"
          >
            {challenge.status === "unconfigured"
              ? copy.turnstileUnconfigured
              : copy.turnstileLoadError}
          </p>
        )}
      </div>
    </div>
  );
}
