import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  CircleHelp,
  CreditCard,
  LogOut,
  Menu as MenuIcon,
  Search,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { useIntl } from "react-intl";
import { EchoSeoLogo } from "@/client/components/EchoSeoLogo";
import { useThemeMenuSection } from "@/client/components/useThemeMenuSection";
import { useOrgMenuSection } from "@/client/features/organizations/OrgSwitcher";
import { LanguageSwitcher } from "@/client/i18n/LanguageSwitcher";
import { AppCommandMenu } from "@/client/layout/AppCommandMenu";
import { opensInApp } from "@/client/lib/menu-link";
import { findNavLabel } from "@/client/navigation/items";
import { Button } from "@/client/ui/button";
import { CommandMenuTrigger } from "@/client/ui/command-menu/command-menu";
import { Menu, type MenuSection } from "@/client/ui/menu";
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
        <Button
          variant="ghost"
          size="lg"
          className="size-11 md:hidden [&_svg]:size-5"
          icon={<MenuIcon />}
          aria-label={intl.formatMessage({ id: "nav.toggleSidebar" })}
          aria-expanded={drawerOpen}
          onClick={onOpenDrawer}
        />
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
            <Button
              variant="ghost"
              size="lg"
              className="rounded-full lg:hidden"
              icon={<Search />}
              aria-label={intl.formatMessage({ id: "shell.search.trigger" })}
              onClick={openSearch}
            />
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

/** Account pages in menu order. */
const ACCOUNT_PAGES = [
  {
    to: BILLING_ROUTE,
    labelId: "account.billing",
    icon: <CreditCard />,
    hostedOnly: true,
  },
  {
    to: "/members",
    labelId: "account.members",
    icon: <Users />,
    hostedOnly: true,
  },
  {
    to: "/settings",
    labelId: "account.settings",
    icon: <Settings />,
    hostedOnly: false,
  },
  {
    to: "/support",
    labelId: "account.help",
    icon: <CircleHelp />,
    hostedOnly: false,
  },
] as const;

const SIGN_OUT = "sign-out";

function AccountMenu() {
  const intl = useIntl();
  const navigate = useNavigate();
  const { data: session } = useSession();
  const isHostedMode = isHostedClientAuthMode();
  const orgs = useOrgMenuSection(isHostedMode);
  const theme = useThemeMenuSection();
  const email = session?.user?.email;
  const label = intl.formatMessage({ id: "account.menuLabel" });

  const sections: MenuSection[] = [
    {
      id: "pages",
      items: ACCOUNT_PAGES.filter(
        (page) => isHostedMode || !page.hostedOnly,
      ).map((page) => ({
        id: page.to,
        href: page.to,
        icon: page.icon,
        label: intl.formatMessage({ id: page.labelId }),
      })),
    },
    theme.section,
  ];
  if (orgs.section) sections.unshift(orgs.section);
  if (isHostedMode && email) {
    sections.push({
      id: "session",
      items: [
        {
          id: SIGN_OUT,
          icon: <LogOut />,
          label: intl.formatMessage({ id: "account.signOut" }),
          danger: true,
        },
      ],
    });
  }

  return (
    <Menu
      align="end"
      width={240}
      aria-label={label}
      trigger={
        <Button
          variant="secondary"
          size="lg"
          className="ml-1 rounded-full"
          icon={
            email ? (
              <span className="text-xs font-semibold uppercase" data-ph-mask>
                {email.slice(0, 1)}
              </span>
            ) : (
              <UserRound />
            )
          }
          aria-label={label}
        />
      }
      header={
        email ? (
          <span className="block truncate text-xs font-medium" data-ph-mask>
            {email}
          </span>
        ) : undefined
      }
      items={sections}
      onSelect={(item, event) => {
        if (item.id === SIGN_OUT) {
          signOutAndRedirect();
          return;
        }
        const page = ACCOUNT_PAGES.find((entry) => entry.to === item.id);
        if (page) {
          if (opensInApp(event)) void navigate({ to: page.to });
          return;
        }
        theme.select(item.id);
        orgs.select(item.id);
      }}
    />
  );
}
