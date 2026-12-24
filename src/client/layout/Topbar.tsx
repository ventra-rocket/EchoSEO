import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  CircleHelp,
  CreditCard,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { useIntl } from "react-intl";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import { ThemePreferenceMenuItems } from "@/client/components/ThemePreferenceMenuItems";
import { OrgSwitcherSection } from "@/client/features/organizations/OrgSwitcher";
import { LanguageSwitcher } from "@/client/i18n/LanguageSwitcher";
import { AppCommandMenu } from "@/client/layout/AppCommandMenu";
import { findNavLabel } from "@/client/navigation/items";
import { CommandMenuTrigger } from "@/client/ui/command-menu/command-menu";
import { signOutAndRedirect, useSession } from "@/lib/auth-client";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { getProjects } from "@/serverFunctions/projects";
import { BILLING_ROUTE } from "@/shared/billing";

export function Topbar({
  drawerOpen,
  projectId,
  pathname,
  onOpenDrawer,
}: {
  drawerOpen: boolean;
  projectId: string | null;
  pathname: string;
  onOpenDrawer: () => void;
}) {
  const intl = useIntl();
  const [searchOpen, setSearchOpen] = useState(false);
  const openSearch = () => setSearchOpen(true);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card/80 px-2 backdrop-blur-md sm:px-4">
      {projectId ? (
        <button
          type="button"
          className="btn btn-square btn-ghost min-h-11 min-w-11 md:hidden"
          aria-label={intl.formatMessage({ id: "nav.toggleSidebar" })}
          aria-expanded={drawerOpen}
          onClick={onOpenDrawer}
        >
          <Menu className="size-5" />
        </button>
      ) : (
        <Link to="/" className="ml-1 flex items-center" aria-label="EchoSEO">
          <EchoSeoLogo variant="lockup" />
        </Link>
      )}
      {projectId ? (
        <Breadcrumb projectId={projectId} pathname={pathname} />
      ) : null}

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {projectId ? (
          <>
            <CommandMenuTrigger
              onClick={openSearch}
              label={intl.formatMessage({ id: "shell.search.trigger" })}
              className="mr-1 hidden w-52 lg:inline-flex"
            />
            <button
              type="button"
              className="btn btn-ghost btn-circle btn-sm text-muted-foreground lg:hidden"
              aria-label={intl.formatMessage({ id: "shell.search.trigger" })}
              onClick={openSearch}
            >
              <Search className="size-4" />
            </button>
            <AppCommandMenu
              projectId={projectId}
              open={searchOpen}
              onOpenChange={setSearchOpen}
            />
          </>
        ) : null}
        <LanguageSwitcher />
        <AccountMenu />
      </div>
    </header>
  );
}

/** Where the user is: the project, then the page. */
function Breadcrumb({
  projectId,
  pathname,
}: {
  projectId: string;
  pathname: string;
}) {
  const intl = useIntl();
  const { data: projects } = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
  });
  const project = projects?.find((entry) => entry.id === projectId);
  const labelId = findNavLabel(projectId, pathname);
  if (!labelId) return null;
  return (
    <nav
      aria-label={intl.formatMessage({ id: "shell.breadcrumb" })}
      className="flex min-w-0 items-center gap-1.5 text-[13px]"
    >
      {project ? (
        <>
          <Link
            to="/p/$projectId"
            params={{ projectId }}
            className="signal-focus hidden max-w-48 truncate rounded text-muted-foreground transition-colors hover:text-foreground sm:block"
            data-ph-mask
          >
            {project.name}
          </Link>
          <ChevronRight
            className="hidden size-3.5 shrink-0 text-muted-foreground/60 sm:block"
            aria-hidden
          />
        </>
      ) : null}
      <span className="truncate font-medium" aria-current="page">
        {intl.formatMessage({ id: labelId })}
      </span>
    </nav>
  );
}

function AccountMenu() {
  const intl = useIntl();
  const { data: session } = useSession();
  const isHostedMode = isHostedClientAuthMode();
  const email = session?.user?.email;

  return (
    <div className="dropdown dropdown-end">
      <button
        type="button"
        tabIndex={0}
        className="btn btn-circle btn-sm ml-1 bg-muted text-foreground"
        aria-label={intl.formatMessage({ id: "account.menuLabel" })}
      >
        {email ? (
          <span className="text-xs font-semibold uppercase" data-ph-mask>
            {email.slice(0, 1)}
          </span>
        ) : (
          <UserRound className="size-4" />
        )}
      </button>
      <ul
        tabIndex={0}
        className="dropdown-content menu z-40 mt-2 min-w-60 border border-border bg-popover p-1.5 text-[13px]"
      >
        {email ? (
          <li className="menu-title max-w-full">
            <span className="truncate text-foreground" data-ph-mask>
              {email}
            </span>
          </li>
        ) : null}
        {isHostedMode ? <OrgSwitcherSection /> : null}
        {isHostedMode ? (
          <>
            <li>
              <Link to={BILLING_ROUTE}>
                <CreditCard className="size-4" />
                {intl.formatMessage({ id: "account.billing" })}
              </Link>
            </li>
            <li>
              <Link to="/members">
                <Users className="size-4" />
                {intl.formatMessage({ id: "account.members" })}
              </Link>
            </li>
          </>
        ) : null}
        <li>
          <Link to="/settings">
            <Settings className="size-4" />
            {intl.formatMessage({ id: "account.settings" })}
          </Link>
        </li>
        <li>
          <Link to="/support">
            <CircleHelp className="size-4" />
            {intl.formatMessage({ id: "account.help" })}
          </Link>
        </li>
        <ThemePreferenceMenuItems />
        {isHostedMode && email ? (
          <li>
            <button
              type="button"
              className="text-error"
              onClick={() => signOutAndRedirect()}
            >
              <LogOut className="size-4" />
              {intl.formatMessage({ id: "account.signOut" })}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
