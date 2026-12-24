import { Link } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import { cn, focusRing } from "@/client/ui/lib/utils";
import type { LinkView } from "@/types/schemas/link-index";

const VIEWS: LinkView[] = ["free", "paid"];
const LABELS = {
  free: "linkIndex.view.free",
  paid: "linkIndex.view.paid",
} as const;

const tabProps = (selected: boolean) => ({
  "aria-current": selected ? ("page" as const) : undefined,
  className: cn(
    "inline-flex h-7 items-center rounded-[8px] px-3 text-[13px] font-medium whitespace-nowrap transition-colors pointer-coarse:h-9",
    selected
      ? "bg-card text-foreground shadow-[0_0_0_1px_var(--color-border),0_1px_3px_rgb(0_0_0/0.08)] dark:bg-[color-mix(in_srgb,var(--color-foreground)_12%,var(--color-card))]"
      : "text-muted-foreground hover:text-foreground",
    focusRing,
  ),
});

/** Switches a page between the free link index and paid DataForSEO data. */
export function LinkViewTabs({
  page,
  projectId,
  active,
}: {
  page: "backlinks" | "domain";
  projectId: string;
  active: LinkView;
}) {
  const intl = useIntl();
  return (
    <nav
      aria-label={intl.formatMessage({ id: "linkIndex.view.label" })}
      className="inline-flex rounded-[10px] bg-muted p-0.5"
    >
      {VIEWS.map((view) =>
        page === "backlinks" ? (
          <Link
            key={view}
            to="/p/$projectId/backlinks"
            params={{ projectId }}
            search={(previous) => ({
              linkView: view,
              target: previous.target,
            })}
            {...tabProps(view === active)}
          >
            <FormattedMessage id={LABELS[view]} />
          </Link>
        ) : (
          <Link
            key={view}
            to="/p/$projectId/domain"
            params={{ projectId }}
            search={(previous) => ({
              linkView: view,
              domain: previous.domain,
            })}
            {...tabProps(view === active)}
          >
            <FormattedMessage id={LABELS[view]} />
          </Link>
        ),
      )}
    </nav>
  );
}
