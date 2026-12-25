import { LogOut, Settings, User } from "lucide-react";
import { useIntl } from "react-intl";
import { useNavigate } from "@tanstack/react-router";
import { useThemeMenuSection } from "@/client/components/useThemeMenuSection";
import { opensInApp } from "@/client/lib/menu-link";
import { Button } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";
import { signOutAndRedirect } from "@/lib/auth-client";

const SIGN_OUT = "sign-out";

// Account menu shared by the onboarding wizard, the onboarding chat and the
// subscribe page, so a signed-in user can reach Settings / theme / sign out from
// screens outside the app shell.
// Fixed top-right; renders nothing until we know the user's email.
//
// Reuses the shell's account.* message ids (see AccountMenu in
// src/client/layout/Topbar.tsx): the label, "Settings" and "Sign out" are the
// exact same facts as in the app shell's account menu.
export function OnboardingAccountMenu({
  email,
}: {
  email: string | undefined;
}) {
  const intl = useIntl();
  const navigate = useNavigate();
  const theme = useThemeMenuSection();
  if (!email) return null;
  const label = intl.formatMessage({ id: "account.menuLabel" });

  return (
    <div className="fixed top-4 right-4 z-20">
      <Menu
        align="end"
        width={240}
        aria-label={label}
        trigger={
          <Button
            variant="secondary"
            size="lg"
            className="rounded-full"
            icon={<User />}
            aria-label={label}
          />
        }
        header={
          <span className="block truncate text-xs font-medium" data-ph-mask>
            {email}
          </span>
        }
        items={[
          {
            id: "pages",
            items: [
              {
                id: "settings",
                href: "/settings",
                icon: <Settings />,
                label: intl.formatMessage({ id: "account.settings" }),
              },
            ],
          },
          theme.section,
          {
            id: "session",
            items: [
              {
                id: SIGN_OUT,
                icon: <LogOut />,
                label: intl.formatMessage({ id: "account.signOut" }),
                danger: true,
              },
            ],
          },
        ]}
        onSelect={(item, event) => {
          if (item.id === SIGN_OUT) signOutAndRedirect();
          else if (!item.href) theme.select(item.id);
          else if (opensInApp(event)) void navigate({ to: "/settings" });
        }}
      />
    </div>
  );
}
