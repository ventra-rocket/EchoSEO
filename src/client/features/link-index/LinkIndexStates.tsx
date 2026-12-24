import type { ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Section } from "@/client/components/Page";
import { QueryErrorAlert } from "@/client/components/QueryErrorAlert";
import { StatStripSkeleton } from "@/client/features/domain/components/StatStripSkeleton";
import { TableLoadingRows } from "@/client/features/domain/components/TableLoadingRows";
import { getLocalizedErrorMessage } from "@/client/lib/error-messages";
import type { LinkIndexInfo } from "@/shared/link-profile";

/** `stats`: how many key numbers sit above the table; 0 for a table alone. */
export function LinkIndexLoading({ stats }: { stats: number }) {
  const intl = useIntl();
  return (
    <>
      {stats > 0 ? <StatStripSkeleton count={stats} /> : null}
      <Section flush title={intl.formatMessage({ id: "linkIndex.loading" })}>
        <TableLoadingRows
          rows={stats > 0 ? 8 : 5}
          label={intl.formatMessage({ id: "linkIndex.loading" })}
        />
      </Section>
    </>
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
    <QueryErrorAlert
      message={
        unavailable
          ? intl.formatMessage({ id: "linkIndex.unavailable" })
          : getLocalizedErrorMessage(intl, error, fallback)
      }
      onRetry={onRetry}
    />
  );
}

/** Where the numbers come from and what they leave out. */
export function LinkIndexSource({
  index,
  children,
}: {
  index: LinkIndexInfo;
  /** What else to know about these numbers. */
  children?: ReactNode;
}) {
  return (
    <footer className="flex max-w-4xl flex-col gap-1.5 text-[13px] text-pretty text-muted-foreground">
      {children}
      <p>
        <FormattedMessage
          id="linkIndex.source"
          values={{
            period: index.period,
            domains: index.domainsInGraph,
            commoncrawl: (chunks) => (
              <SourceLink href="https://commoncrawl.org/web-graphs">
                {chunks}
              </SourceLink>
            ),
            crux: (chunks) => (
              <SourceLink href="https://github.com/zakird/crux-top-lists">
                {chunks}
              </SourceLink>
            ),
          }}
        />
      </p>
    </footer>
  );
}

function SourceLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-current"
    >
      {children}
    </a>
  );
}
