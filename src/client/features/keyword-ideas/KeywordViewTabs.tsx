import { Link } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import { cn, focusRing } from "@/client/ui/lib/utils";

type KeywordView = "ideas" | "volume";

/** Switches keyword research between free ideas and paid search volume. */
export function KeywordViewTabs({
  projectId,
  active,
}: {
  projectId: string;
  active: KeywordView;
}) {
  const intl = useIntl();
  return (
    <nav
      aria-label={intl.formatMessage({ id: "keywordResearch.page.title" })}
      className="flex rounded-[10px] bg-muted p-0.5"
    >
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
          className={cn(
            "flex h-8 items-center rounded-[8px] px-3.5 text-[13.5px] font-medium whitespace-nowrap transition-colors",
            focusRing,
            view === active
              ? "bg-card text-foreground shadow-[0_0_0_1px_var(--color-border),0_1px_3px_rgb(0_0_0/0.08)] dark:bg-[color-mix(in_srgb,var(--color-foreground)_12%,var(--color-card))]"
              : "text-muted-foreground hover:text-foreground",
          )}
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
