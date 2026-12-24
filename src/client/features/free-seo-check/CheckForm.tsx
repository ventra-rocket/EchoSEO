import { Check, CircleAlert, Globe, LoaderCircle } from "lucide-react";
import type { Locale } from "@/client/i18n/config";
import { alertVariants } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { fieldClass } from "@/client/ui/field-class";
import { cn } from "@/client/ui/lib/utils";
import { ChallengeField } from "./ChallengeField";
import type { LandingCopy } from "./landing-copy";
import type { FreeCheck } from "./use-free-check";

/** The page's one action: an address and a button, with the bot check below. */
export function CheckForm({
  check,
  copy,
  locale,
}: {
  check: FreeCheck;
  copy: LandingCopy;
  locale: Locale;
}) {
  const { status, submitQueued, urlError, errorMessage } = check;
  const busy = status === "loading" || submitQueued;

  return (
    <div className="space-y-4">
      <form
        onSubmit={check.handleSubmit}
        className="space-y-4 rounded-2xl border border-border bg-card p-4 text-left shadow-sm sm:p-5"
      >
        <div>
          <label htmlFor="fsc-url" className="text-[13px] font-medium">
            {copy.urlLabel}
          </label>
          <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <div className="relative">
                <Globe
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  ref={check.urlInputRef}
                  id="fsc-url"
                  // `text` + inputMode, not type="url": native url validation
                  // rejects the schemeless "example.com" this checker is built
                  // to accept. The format check is validate-check-url.ts.
                  type="text"
                  name="url"
                  inputMode="url"
                  className={cn(
                    fieldClass,
                    "h-12 scroll-mt-40 rounded-xl pr-3.5 pl-10.5 text-base",
                  )}
                  placeholder={copy.urlPlaceholder}
                  value={check.url}
                  onChange={(event) => check.changeUrl(event.target.value)}
                  autoComplete="off"
                  required
                  aria-invalid={urlError ? true : undefined}
                  aria-describedby={urlError ? "fsc-url-error" : undefined}
                />
              </div>
              {urlError ? (
                <p
                  id="fsc-url-error"
                  role="alert"
                  className="mt-2 text-[13px] text-red-600 dark:text-red-400"
                >
                  {urlError}
                </p>
              ) : null}
            </div>
            {/* Never `disabled`. A grey dead button is the page's only action
                at first paint, and when the challenge fails to render it stays
                dead with nothing said. `aria-disabled` announces the busy state
                without blocking the click that queues the check. */}
            <Button
              type="submit"
              size="lg"
              className="h-12 rounded-xl px-6 text-[15px] pointer-coarse:h-12"
              aria-disabled={busy}
              icon={
                busy ? (
                  <LoaderCircle className="animate-spin motion-reduce:animate-none" />
                ) : undefined
              }
            >
              {status === "loading"
                ? copy.submitLoading
                : submitQueued
                  ? copy.submitVerifying
                  : copy.submitIdle}
            </Button>
          </div>
          {/* The queued wait is a button-label swap, which assistive tech does
              not announce — this mirror does, so the wait is not silent as well
              as slow. "loading" is left to the scan section, which announces
              itself. */}
          <span role="status" aria-live="polite" className="sr-only">
            {submitQueued ? copy.submitVerifying : ""}
          </span>
        </div>

        <ChallengeField
          copy={copy}
          locale={locale}
          challenge={check.challenge}
          challengeAttempt={check.challengeAttempt}
          onToken={check.acceptToken}
          onExpire={check.expireToken}
          onLoadError={check.abandonChallenge}
        />
      </form>

      {errorMessage ? (
        // The kit's Alert reads its close label from react-intl, which has no
        // provider here, so this borrows only its surface.
        <div
          id="fsc-check-error"
          role="alert"
          className={cn(alertVariants({ tone: "danger" }), "text-left")}
        >
          <CircleAlert
            className="mt-0.5 size-4.5 shrink-0 text-(--alert-tone)"
            aria-hidden="true"
          />
          {errorMessage}
        </div>
      ) : null}

      <ul className="mx-auto grid w-fit gap-x-8 gap-y-2 text-left text-[13px] text-muted-foreground sm:grid-cols-2">
        {copy.trustSignals.map((signal) => (
          <li key={signal} className="flex items-center gap-1.5">
            <Check
              className="size-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            {signal}
          </li>
        ))}
      </ul>
    </div>
  );
}
