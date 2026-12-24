import * as React from "react";
import { useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { NavDrawer, SideNavigation } from "@/client/layout/AppShellParts";
import { Topbar } from "@/client/layout/Topbar";
import { GscReEngagementModal } from "@/client/features/gsc/GscReEngagementModal";
import { getProjects } from "@/serverFunctions/projects";
import { getLastProjectId } from "@/client/lib/active-project";

const MAIN_CONTENT_ID = "app-main-content";

export function AuthenticatedAppLayout({
  children,
  projectId,
  banner,
}: {
  children: React.ReactNode;
  projectId?: string;
  banner?: React.ReactNode;
}) {
  const intl = useIntl();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  // On non-project pages (e.g. /settings) there's no projectId in the URL, so
  // derive one for the nav/switcher: prefer the last-visited project, else the
  // most recent. The whole authenticated tree renders inside <ClientOnly> (see
  // __root.tsx), so localStorage can be read synchronously during the first
  // render — this lets the sidebar show the full project nav on the very first
  // paint instead of briefly flashing only the always-visible Connect group
  // while projects load.
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
    enabled: !projectId,
  });
  const [rememberedProjectId] = React.useState<string | null>(() =>
    getLastProjectId(),
  );
  const fallbackProjects = projectsQuery.data ?? [];
  const fallbackProjectId =
    fallbackProjects.find((project) => project.id === rememberedProjectId)
      ?.id ??
    fallbackProjects[0]?.id ??
    null;
  // Once the projects list loads, fallbackProjectId is the validated choice
  // (remembered-if-valid, else most recent). Before it loads, fall back to the
  // remembered id so the project nav renders immediately; a stale id here only
  // builds links that self-correct via the route guard once data arrives.
  const headerProjectId = projectId ?? fallbackProjectId ?? rememberedProjectId;
  const openDrawer = React.useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = React.useCallback(() => setDrawerOpen(false), []);

  React.useEffect(() => {
    if (!projectId) {
      setDrawerOpen(false);
    }
  }, [projectId]);

  // The drawer only exists below the desktop breakpoint (its overlay is
  // `xl:hidden`). If the viewport crosses into desktop while the drawer is open,
  // close it — otherwise the shell stays `inert` behind a now-hidden dialog and
  // the whole app becomes uninteractable.
  React.useEffect(() => {
    if (!drawerOpen) return;
    const desktop = window.matchMedia("(min-width: 1280px)");
    if (desktop.matches) {
      setDrawerOpen(false);
      return;
    }
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setDrawerOpen(false);
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, [drawerOpen]);

  const focusMainContent = React.useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      const main = document.getElementById(MAIN_CONTENT_ID);
      main?.focus();
      main?.scrollIntoView();
    },
    [],
  );

  return (
    <div className="h-[100dvh] bg-background text-foreground">
      {/* The whole shell goes inert while the drawer owns the screen, so focus
          stays trapped in the dialog and the background is hidden from AT. */}
      <div inert={drawerOpen} className="flex h-full min-h-0">
        {/* Kept in the tab order at full size and pushed off-screen with a
            transform (not clipped to 1px like sr-only, which some browsers drop
            from sequential focus), so it is reliably the first Tab stop and
            reveals itself on focus. */}
        <a
          href={`#${MAIN_CONTENT_ID}`}
          onClick={focusMainContent}
          className="signal-focus fixed left-4 top-3 z-[60] -translate-y-20 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium shadow-lg focus:translate-y-0"
        >
          {intl.formatMessage({ id: "shell.skipToContent" })}
        </a>

        {headerProjectId ? (
          <SideNavigation projectId={headerProjectId} onExpand={openDrawer} />
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            drawerOpen={drawerOpen}
            projectId={headerProjectId}
            pathname={location.pathname}
            onOpenDrawer={openDrawer}
          />
          {banner}
          {/* The only scroll container, and the skip link's target. */}
          <div
            id={MAIN_CONTENT_ID}
            tabIndex={-1}
            className="min-h-0 min-w-0 flex-1 overflow-auto outline-none"
          >
            {children}
          </div>
        </div>
      </div>

      <NavDrawer
        open={drawerOpen}
        projectId={headerProjectId}
        onClose={closeDrawer}
      />

      <GscReEngagementModal projectId={headerProjectId} />
    </div>
  );
}
