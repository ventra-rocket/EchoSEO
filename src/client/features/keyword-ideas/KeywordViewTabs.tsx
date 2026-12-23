import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

type KeywordView = "ideas" | "volume";

/** Switches keyword research between free ideas and paid search volume. */
export function KeywordViewTabs({
  projectId,
  active,
}: {
  projectId: string;
  active: KeywordView;
}) {
  return (
    <nav className="tabs tabs-box w-fit">
      {(["ideas", "volume"] as const).map((view) => (
        <Link
          key={view}
          to="/p/$projectId/keywords"
          params={{ projectId }}
          search={(previous) => ({
            kwView: view,
            q: previous.q,
            loc: previous.loc,
          })}
          aria-current={view === active ? "page" : undefined}
          className={`tab ${view === active ? "tab-active" : ""}`}
        >
          <FormattedMessage
            id={
              view === "ideas"
                ? "keywordIdeas.view.ideas"
                : "keywordIdeas.view.volume"
            }
          />
        </Link>
      ))}
    </nav>
  );
}
