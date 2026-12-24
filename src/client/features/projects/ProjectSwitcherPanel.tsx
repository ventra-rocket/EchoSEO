import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { Check, FolderCog, Search } from "lucide-react";
import { Input } from "@/client/ui/input";
import { cn } from "@/client/ui/lib/utils";
import type { ProjectSummary } from "./types";

// Below this many projects the plain list is faster to scan than a search box.
const SEARCH_THRESHOLD = 8;

/**
 * What the project switcher opens: a search box once the list is long, the
 * projects, and a link to manage them. Focus stays on the search box (or on the
 * list when there is none) while the arrow keys move the highlighted project.
 */
export function ProjectSwitcherPanel({
  projects,
  activeProjectId,
  ready,
  onSelect,
  onManage,
}: {
  projects: ProjectSummary[];
  activeProjectId: string | null;
  /** The panel is in place, so it may take focus. */
  ready: boolean;
  onSelect: (project: ProjectSummary) => void;
  onManage: () => void;
}) {
  const intl = useIntl();
  const listId = useId();
  const optionId = (project: ProjectSummary) => `${listId}-${project.id}`;
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(() =>
    Math.max(
      projects.findIndex((project) => project.id === activeProjectId),
      0,
    ),
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const manageRef = useRef<HTMLAnchorElement>(null);

  const showSearch = projects.length >= SEARCH_THRESHOLD;
  const normalizedQuery = query.trim().toLowerCase();
  const filteredProjects = normalizedQuery
    ? projects.filter(
        (project) =>
          project.name.toLowerCase().includes(normalizedQuery) ||
          project.domain?.toLowerCase().includes(normalizedQuery),
      )
    : projects;
  const highlighted = filteredProjects.at(highlightIndex);

  useEffect(() => {
    if (!ready) return;
    (inputRef.current ?? listRef.current ?? manageRef.current)?.focus({
      preventScroll: true,
    });
  }, [ready]);

  // Keep the highlight visible while arrowing through a scrolled list, and show
  // the current project when the panel opens.
  useEffect(() => {
    if (!ready) return;
    listRef.current
      ?.querySelector('[data-highlighted="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [ready, highlightIndex]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = highlightIndex + (event.key === "ArrowDown" ? 1 : -1);
      setHighlightIndex(
        Math.max(Math.min(next, filteredProjects.length - 1), 0),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (highlighted) onSelect(highlighted);
    }
  };

  const activeDescendant = highlighted ? optionId(highlighted) : undefined;

  return (
    <>
      {showSearch ? (
        <div className="shrink-0 border-b border-border p-2">
          <Input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-autocomplete="list"
            aria-controls={listId}
            aria-activedescendant={activeDescendant}
            aria-label={intl.formatMessage({
              id: "projectSwitcher.searchAria",
            })}
            placeholder={intl.formatMessage({
              id: "projectSwitcher.searchPlaceholder",
            })}
            icon={<Search />}
            data-ph-mask
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setHighlightIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
        </div>
      ) : null}

      {/* The list scrolls on its own, so a workspace with many projects never
          pushes the footer past the viewport edge. */}
      {projects.length > 0 ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={intl.formatMessage({ id: "projectSwitcher.listAria" })}
          tabIndex={showSearch ? -1 : 0}
          aria-activedescendant={showSearch ? undefined : activeDescendant}
          onKeyDown={showSearch ? undefined : handleKeyDown}
          className="max-h-[min(60vh,21rem)] min-h-0 overflow-y-auto overscroll-contain p-1 outline-none"
        >
          {filteredProjects.map((project, index) => {
            const isActive = project.id === activeProjectId;
            const isHighlighted = index === highlightIndex;
            return (
              <li
                key={project.id}
                id={optionId(project)}
                role="option"
                aria-selected={isActive}
                data-highlighted={isHighlighted || undefined}
                onClick={() => onSelect(project)}
                onPointerMove={() => setHighlightIndex(index)}
                className={cn(
                  "flex min-h-8 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 select-none pointer-coarse:min-h-11",
                  isHighlighted && "bg-foreground/7",
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate" data-ph-mask>
                    {project.name}
                  </span>
                  {project.domain ? (
                    <span
                      className="truncate text-xs text-muted-foreground"
                      data-ph-mask
                    >
                      {project.domain}
                    </span>
                  ) : null}
                </span>
                {isActive ? (
                  <Check className="size-4 shrink-0 text-primary" aria-hidden />
                ) : null}
              </li>
            );
          })}
          {filteredProjects.length === 0 ? (
            <li
              role="presentation"
              className="px-2.5 py-1.5 break-words text-muted-foreground"
            >
              {intl.formatMessage(
                { id: "projectSwitcher.noMatches" },
                { query: query.trim() },
              )}
            </li>
          ) : null}
        </ul>
      ) : null}

      <div
        className={cn(
          "shrink-0 p-1",
          projects.length > 0 && "border-t border-border",
        )}
      >
        <Link
          ref={manageRef}
          to="/projects"
          onClick={onManage}
          className="flex min-h-8 items-center gap-2.5 rounded-lg px-2.5 py-1.5 outline-none pointer-coarse:min-h-11 hover:bg-foreground/7 focus-visible:bg-foreground/7"
        >
          <FolderCog className="size-4 text-muted-foreground" />
          {intl.formatMessage({ id: "projectSwitcher.manage" })}
        </Link>
      </div>
    </>
  );
}
