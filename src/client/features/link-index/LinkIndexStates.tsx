import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import type { LinkIndexInfo } from "@/shared/link-profile";

export function LinkIndexLoading() {
  return (
    <p
      role="status"
      className="flex items-center gap-2 p-6 text-sm text-base-content/70"
    >
      <Loader2 className="size-4 animate-spin" />
      <FormattedMessage id="linkIndex.loading" />
    </p>
  );
}

export function LinkIndexError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const intl = useIntl();
  const fallback = intl.formatMessage({ id: "linkIndex.error" });
  const unavailable =
    error instanceof Error && error.message === "UPSTREAM_UNAVAILABLE";
  return (
    <div role="alert" className="alert alert-error">
      <span className="text-sm">
        {unavailable
          ? intl.formatMessage({ id: "linkIndex.unavailable" })
          : getLocalizedErrorMessage(intl, error, fallback)}
      </span>
      <button type="button" className="btn btn-sm" onClick={onRetry}>
        <FormattedMessage id="common.action.retry" />
      </button>
    </div>
  );
}

export function LinkIndexHint({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-base-300 p-6 text-sm text-base-content/70">
      {children}
    </p>
  );
}

/** Where the numbers come from and what they leave out. */
export function LinkIndexSource({ index }: { index: LinkIndexInfo }) {
  return (
    <p className="text-xs text-base-content/60">
      <FormattedMessage
        id="linkIndex.source"
        values={{
          period: index.period,
          domains: index.domainsInGraph,
          commoncrawl: (chunks) => (
            <a
              href="https://commoncrawl.org/web-graphs"
              target="_blank"
              rel="noreferrer"
              className="link"
            >
              {chunks}
            </a>
          ),
          crux: (chunks) => (
            <a
              href="https://github.com/zakird/crux-top-lists"
              target="_blank"
              rel="noreferrer"
              className="link"
            >
              {chunks}
            </a>
          ),
        }}
      />
    </p>
  );
}
