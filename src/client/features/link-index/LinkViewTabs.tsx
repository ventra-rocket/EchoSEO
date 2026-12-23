import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";
import type { LinkView } from "@/types/schemas/link-index";

const VIEWS: LinkView[] = ["free", "paid"];
const LABELS = {
  free: "linkIndex.view.free",
  paid: "linkIndex.view.paid",
} as const;

const tabProps = (selected: boolean) => ({
  "aria-current": selected ? ("page" as const) : undefined,
  className: `tab ${selected ? "tab-active" : ""}`,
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
  return (
    <nav className="tabs tabs-box w-fit">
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
