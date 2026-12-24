import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { checkPagePath } from "@/shared/free-seo-check";
import type { Locale } from "@/client/i18n/config";
import { Button } from "@/client/ui/button";
import { CHECK_RESULT_COPY } from "./check-result-copy";

/**
 * The share URL for the check just run: the (already rewritten) address, with
 * a copy control beside it. Renders only after a successful check, so
 * `window` is always available. Clipboard access can be denied or absent —
 * the failed state points at the address bar, which now holds the same URL.
 */
export function ShareLinkRow({
  checkId,
  locale,
}: {
  checkId: string;
  locale: Locale;
}) {
  const copy = CHECK_RESULT_COPY[locale].share;
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );

  // The confirmation is transient; the control returns to a copyable state.
  useEffect(() => {
    if (copyState !== "copied") return;
    const timer = setTimeout(() => setCopyState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [copyState]);

  const shareUrl = new URL(
    checkPagePath(checkId),
    window.location.origin,
  ).toString();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border bg-card py-2 pr-2 pl-3.5 text-[13px] shadow-xs">
      <span className="font-medium">{copy.linkLabel}</span>
      <code className="order-last min-w-0 basis-full truncate font-mono text-xs text-muted-foreground sm:order-none sm:flex-1 sm:basis-0">
        {shareUrl}
      </code>
      <Button
        variant="secondary"
        size="sm"
        className="ml-auto"
        icon={copyState === "copied" ? <Check /> : <Link2 />}
        onClick={() => void copyLink()}
      >
        {copyState === "copied" ? copy.copied : copy.copyButton}
      </Button>
      {/* The visible confirmation is a button-label swap, which assistive
          tech does not announce — this mirror does. */}
      <span role="status" className="sr-only">
        {copyState === "copied" ? copy.copied : ""}
      </span>
      {copyState === "failed" ? (
        <p
          role="alert"
          className="order-last w-full text-red-600 dark:text-red-400"
        >
          {copy.copyFailed}
        </p>
      ) : null}
    </div>
  );
}
