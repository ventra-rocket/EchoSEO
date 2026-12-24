import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  checkPagePath,
  FREE_SEO_CHECK_API_PATH,
  type FreeSeoCheckRequest,
} from "@/shared/free-seo-check";
import type { Locale } from "@/client/i18n/config";
import type { LiteReport } from "@/server/services/seo-check/types";
import { seedCheckView } from "./check-view-cache";
import type { LandingCopy } from "./landing-copy";
import { useQueuedSubmitDeadline } from "./queued-submit-deadline";
import { useLiveStateScroll } from "./use-live-state-scroll";
import { useTurnstileSiteKey } from "./use-turnstile-site-key";
import { isValidCheckUrl } from "./validate-check-url";

interface CheckResponse {
  report: LiteReport;
  cached: boolean;
  /** Whether the Deep tier is currently accepting requests (kill-switch off). */
  deepAvailable: boolean;
  /**
   * The shareable `/c/{id}` snapshot minted for this check — null when the
   * snapshot write failed, in which case the report still renders and only the
   * share URL is missing.
   */
  checkId: string | null;
}

interface CheckErrorResponse {
  error: string;
}

/**
 * One check from the landing's form: the address, the bot check that has to
 * clear first, the request, and what came back.
 */
export function useFreeCheck(locale: Locale, copy: LandingCopy) {
  const challenge = useTurnstileSiteKey();
  const [url, setUrl] = useState("");
  /** Client-side format error under the URL field — see validate-check-url.ts. */
  const [urlError, setUrlError] = useState<string | null>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "done">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // The whole response, not just the report: the Deep tier's availability rides
  // along with it and both belong to the same check.
  const [result, setResult] = useState<CheckResponse | null>(null);
  // Bumping this remounts the Turnstile widget, which is the only way to get a
  // fresh token: the API verifies (and so consumes) the token before it does
  // anything else, so any rejected submit — an unreachable site, a typo'd URL —
  // burns it. Without the remount the retry button stays disabled until
  // Turnstile self-refreshes, and the visitor's obvious next move is dead.
  const [challengeAttempt, setChallengeAttempt] = useState(0);
  /**
   * The mounted widget failed to load or render, so it can never mint a token
   * again. Remembered rather than acted on: remounting right inside
   * `onLoadError` would loop forever when the script is blocked outright, so
   * the remount waits for the visitor's next submit.
   */
  const [challengeFailed, setChallengeFailed] = useState(false);
  /** A submit made before the bot check produced a token — held, not dropped. */
  const [submitQueued, setSubmitQueued] = useState(false);

  /**
   * A Turnstile token is single use, so it is spent once a check comes back —
   * whether the check succeeded or failed. Both outcomes have to renew it.
   *
   * Only the failure path used to. A visitor whose first check WORKED kept the
   * spent token in state, so their second check replayed it: siteverify
   * answered `timeout-or-duplicate`, the page said "Verification failed —
   * please retry the checkbox above", and the checkbox beside it read
   * "Success!". Nothing about that is retryable by the visitor, and the first
   * check working is what made the second one fail.
   */
  function renewChallenge() {
    setTurnstileToken(null);
    setChallengeAttempt((attempt) => attempt + 1);
  }

  function failWith(message: string) {
    setErrorMessage(message);
    setStatus("error");
    setSubmitQueued(false);
    renewChallenge();
  }

  /**
   * Both ways a challenge can turn out unable to answer — the widget reporting
   * failure, and a queued submit outliving its deadline — end here. The queue is
   * released so the button cannot sit on "starting", and the failure is
   * remembered rather than acted on: remounting from here would loop forever
   * when the script is blocked outright, so the remount waits for the visitor's
   * next submit.
   */
  function abandonChallenge() {
    setChallengeFailed(true);
    setSubmitQueued(false);
    setErrorMessage(copy.turnstileLoadError);
  }

  async function runCheck(token: string) {
    setStatus("loading");
    setErrorMessage(null);
    setResult(null);

    try {
      const payload: FreeSeoCheckRequest = {
        url: url.trim(),
        turnstileToken: token,
        locale,
      };
      const response = await fetch(FREE_SEO_CHECK_API_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // This API answers JSON on every path it controls, its own errors
      // included. An HTML reply means the request died before reaching any
      // handler and the edge answered instead — which is what a Worker killed
      // mid-check looks like from here. That is not the transient blip
      // `errorDefault` describes: it recurs on every attempt at the same URL,
      // so it gets a message that does not send the visitor round in circles.
      if (!response.headers.get("content-type")?.includes("application/json")) {
        failWith(copy.errorUnfinished);
        return;
      }

      const body: CheckResponse | CheckErrorResponse = await response.json();

      if (!response.ok || "error" in body) {
        const code = "error" in body ? body.error : "INTERNAL_ERROR";
        failWith(copy.errors[code] ?? copy.errorDefault);
        return;
      }

      setResult(body);
      setStatus("done");
      // PSI-style: the address bar becomes the share URL, refresh-safe. Changing
      // it to `/c/{id}` navigates the router there (TanStack patches history, so
      // even a raw `replaceState` is a navigation) — so hand that page the report
      // we already hold, letting it render instantly instead of re-fetching and
      // flashing its own loading state. Skipped when the snapshot write failed —
      // a URL that 404s is worse than none.
      if (body.checkId) {
        seedCheckView(body.checkId, {
          report: body.report,
          locale,
          // The scan just finished; the snapshot's own createdAt is
          // authoritative on any later fetch, but for this immediate hand-off
          // "now" is that same instant.
          createdAt: new Date().toISOString(),
          deepAvailable: body.deepAvailable,
        });
        window.history.replaceState(null, "", checkPagePath(body.checkId));
      }
      renewChallenge();
    } catch {
      failWith(copy.errorDefault);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (status === "loading" || submitQueued) return;
    // Reject unfetchable input before anything touches the challenge: the API
    // verifies (and so consumes) the Turnstile token before it validates the
    // URL, so submitting a typo used to burn the token on a doomed request
    // and answer with "we couldn't reach that site".
    if (!isValidCheckUrl(url)) {
      setUrlError(copy.urlInvalid);
      urlInputRef.current?.focus();
      return;
    }
    setUrlError(null);
    // No token yet means the bot check has not finished, not that the visitor
    // did anything wrong. Hold the intent and run it the moment the token
    // lands, rather than dropping the click and leaving the page inert.
    if (!turnstileToken) {
      // A widget that failed to load is not "still finishing" — queueing
      // behind it would spin forever. The submit is the visitor's retry:
      // remount the challenge so the queued intent waits on one that can
      // actually deliver, and if it fails again `onLoadError` re-releases
      // the queue with the same actionable error.
      if (challengeFailed) {
        setChallengeFailed(false);
        setErrorMessage(null);
        renewChallenge();
      }
      setSubmitQueued(true);
      return;
    }
    void runCheck(turnstileToken);
  }

  useEffect(() => {
    if (!submitQueued || !turnstileToken) return;
    setSubmitQueued(false);
    void runCheck(turnstileToken);
    // `runCheck` is redefined every render; depending on it would re-fire this.
    // The queue is keyed by the two values that actually gate the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitQueued, turnstileToken]);

  // The queue's own deadline. Turnstile's callbacks stay the faster exit when
  // they fire, but a widget that renders and never answers has no callback at
  // all until Cloudflare's own error timing — 44s of a button stuck on
  // "starting".
  useQueuedSubmitDeadline(submitQueued, turnstileToken, abandonChallenge);

  // A challenge that can never produce the token a queued submit is waiting
  // for — no key configured, or the config fetch failed/timed out — must
  // release the queue instead of leaving the button "starting". The two
  // terminal states carry different messages: "unconfigured" is a fact about
  // the deployment, "unavailable" only means the config could not be loaded.
  useEffect(() => {
    if (
      challenge.status === "loading" ||
      challenge.status === "ready" ||
      !submitQueued
    )
      return;
    setSubmitQueued(false);
    setErrorMessage(
      challenge.status === "unconfigured"
        ? copy.turnstileUnconfigured
        : copy.turnstileLoadError,
    );
  }, [
    challenge.status,
    submitQueued,
    copy.turnstileUnconfigured,
    copy.turnstileLoadError,
  ]);

  // Keep the reader on whatever the check is doing right now — see the hook.
  useLiveStateScroll(status, Boolean(result));

  return {
    url,
    urlError,
    urlInputRef,
    status,
    errorMessage,
    result,
    challenge,
    challengeAttempt,
    /** The submit is held until the bot check answers. */
    submitQueued,
    changeUrl: (value: string) => {
      setUrl(value);
      if (urlError) setUrlError(null);
    },
    handleSubmit,
    acceptToken: (token: string) => {
      // The render-timeout can call a widget failed and the widget still
      // paint late — a token supersedes that.
      setChallengeFailed(false);
      setTurnstileToken(token);
    },
    expireToken: () => setTurnstileToken(null),
    abandonChallenge,
  };
}

export type FreeCheck = ReturnType<typeof useFreeCheck>;
