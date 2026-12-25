import { useEffect, useState, type KeyboardEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { ChevronsUpDown } from "lucide-react";
import { getProjects } from "@/serverFunctions/projects";
import { setLastProjectId } from "@/client/lib/active-project";
import { cn, focusRing } from "@/client/ui/lib/utils";
import {
  FLOAT_FADE,
  FLOAT_SURFACE,
  useFloating,
} from "@/client/ui/use-floating";
import { ProjectSwitcherPanel } from "./ProjectSwitcherPanel";
import type { ProjectSummary } from "./types";

export function ProjectSwitcher({
  activeProjectId,
  variant = "topbar",
  onCloseDrawer,
}: {
  activeProjectId: string | null;
  variant?: "topbar" | "sidebar";
  // Mobile sidebar passes this so switching / navigating away also closes the
  // drawer overlay.
  onCloseDrawer?: () => void;
}) {
  const intl = useIntl();
  const navigate = useNavigate();
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
  });
  const projects = projectsQuery.data ?? [];
  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? null;

  const isSidebar = variant === "sidebar";
  const [open, setOpen] = useState(false);
  const { triggerRef, floatingRef, portalHost, style, closing, ready } =
    useFloating<HTMLButtonElement, HTMLDivElement>({
      open,
      offset: 6,
      align: isSidebar ? "start" : "end",
      matchWidth: isSidebar,
    });

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !triggerRef.current?.contains(target) &&
        !floatingRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, triggerRef, floatingRef]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !open) return;
    // Marked as handled, so the drawer around the switcher stays open.
    event.preventDefault();
    close();
  };

  const handleSelect = (project: ProjectSummary) => {
    close();
    onCloseDrawer?.();
    if (project.id === activeProjectId) return;
    setLastProjectId(project.id);
    void navigate({
      to: "/p/$projectId/keywords",
      params: { projectId: project.id },
    });
  };

  const label = intl.formatMessage({ id: "projectSwitcher.switch" });

  return (
    <div
      className={isSidebar ? "w-full" : undefined}
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        // Tabbing past either end leaves the switcher, so it closes.
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "flex items-center gap-2 px-3 text-left transition-colors hover:bg-muted/60",
          focusRing,
          isSidebar
            ? "min-h-10 w-full justify-between rounded-xl border border-border bg-background py-1.5"
            : "h-10 max-w-48 rounded-full",
        )}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" || open) return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium" data-ph-mask>
            {activeProject?.name ??
              intl.formatMessage({ id: "projectSwitcher.select" })}
          </span>
          {activeProject?.domain ? (
            <span
              className="truncate text-xs text-muted-foreground"
              data-ph-mask
            >
              {activeProject.domain}
            </span>
          ) : null}
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
      </button>

      {/* Rendered in place rather than in a portal: inside the nav drawer it
          then belongs to the drawer's focus trap, and Tab reaches the footer. */}
      {portalHost ? (
        <div
          ref={floatingRef}
          style={style}
          role="dialog"
          aria-label={label}
          data-state={closing ? "closed" : "open"}
          className={cn(
            "z-[60] flex flex-col overflow-hidden",
            !isSidebar && "w-64",
            FLOAT_SURFACE,
            FLOAT_FADE,
          )}
        >
          <ProjectSwitcherPanel
            projects={projects}
            activeProjectId={activeProjectId}
            ready={ready}
            onSelect={handleSelect}
            onManage={() => {
              setOpen(false);
              onCloseDrawer?.();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
